package com.sprevn.service;

import com.sprevn.entity.ProjectAttachment;
import com.sprevn.mapper.ProjectAttachmentMapper;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.sql.SQLException;
import java.util.List;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class ProjectAttachmentServiceTest {
    private static final String A = "a1111111-1111-1111-1111-111111111111";
    private static final String B = "b2222222-2222-2222-2222-222222222222";
    private final ProjectAttachmentMapper mapper = mock(ProjectAttachmentMapper.class);
    private final ProjectAttachmentStorage storage = mock(ProjectAttachmentStorage.class);
    private final ProjectAttachmentService service = new ProjectAttachmentService(mapper, storage);

    private ProjectAttachment item(String id, Long projectId) { return new ProjectAttachment(id, projectId, "설명서.pdf", 9, 0); }
    private MockMultipartFile pdf() { return new MockMultipartFile("file", "설명서.pdf", "application/pdf", "%PDF-1.7\n".getBytes(StandardCharsets.UTF_8)); }

    @Test void projectWithoutMigrationStillLoadsAndCanSaveEmptyList() {
        when(mapper.findForProject(1L)).thenThrow(missingTable());
        assertTrue(service.forProject(1L).isEmpty());
        service.replaceForProject(1L, List.of());
        verify(mapper, never()).createTableIfMissing();
        verify(mapper, never()).attach(anyString(), anyLong(), anyInt());
    }

    @Test void firstUploadInitializesOnlyMissingTableAndReturnsPendingMetadata() throws Exception {
        when(mapper.find(anyString())).thenThrow(missingTable());
        ProjectAttachment file = service.upload(pdf());
        assertEquals("설명서.pdf", file.getFileName());
        assertNull(file.getProjectId());
        assertEquals(9, file.getSizeBytes());
        verify(mapper).createTableIfMissing();
        verify(storage).upload(eq(file.getFileId()), any(byte[].class));
        verify(mapper).insertPending(file);
    }

    @Test void failedMetadataInsertCleansUpStorage() throws Exception {
        when(mapper.insertPending(any())).thenThrow(new IllegalStateException("db failure"));
        assertThrows(IllegalStateException.class, () -> service.upload(pdf()));
        verify(storage).delete(anyString());
    }

    @Test void rejectsUnsafeNamesAndUnsupportedOrMismatchedFiles() {
        for (String name : List.of("../file.pdf", "a/b.pdf", "a\\b.pdf", "bad\r\nname.pdf", "")) {
            assertThrows(IllegalArgumentException.class, () -> ProjectAttachmentService.validateFileName(name));
        }
        assertThrows(IllegalArgumentException.class, () -> service.upload(new MockMultipartFile("file", "malware.exe", "application/octet-stream", new byte[]{1, 2})));
        assertThrows(IllegalArgumentException.class, () -> service.upload(new MockMultipartFile("file", "fake.pdf", "application/pdf", "MZ".getBytes())));
        assertThrows(IllegalArgumentException.class, () -> service.upload(new MockMultipartFile("file", "huge.pdf", "application/pdf", new byte[ProjectAttachmentStorage.MAX_BYTES + 1])));
        verifyNoInteractions(mapper, storage);
    }

    @Test void fileSignaturesSupportKoreanAndOfficeDocuments() {
        ProjectAttachmentService.validateFormat("문서.PDF", "%PDF-1.7".getBytes());
        ProjectAttachmentService.validateFormat("문서.hwp", new byte[]{(byte)0xd0,(byte)0xcf,0x11,(byte)0xe0,(byte)0xa1,(byte)0xb1,0x1a,(byte)0xe1});
        for (String name : List.of("a.hwpx", "a.docx", "a.xlsx", "a.pptx", "a.zip")) ProjectAttachmentService.validateFormat(name, new byte[]{'P','K',3,4});
        ProjectAttachmentService.validateFormat("자료.csv", "한글,가치\n1,2".getBytes(StandardCharsets.UTF_8));
    }

    @Test void omittedAttachmentIdsPreservePreviousFiles() {
        service.replaceForProject(1L, null);
        verifyNoInteractions(mapper, storage);
    }

    @Test void claimsPendingFilesAndRejectsCrossProjectIds() {
        when(mapper.findForProject(1L)).thenReturn(List.of());
        when(mapper.lock(A)).thenReturn(item(A, null));
        when(mapper.lock(B)).thenReturn(item(B, 2L));
        assertThrows(IllegalArgumentException.class, () -> service.replaceForProject(1L, List.of(A, B)));
        verify(mapper, never()).attach(anyString(), anyLong(), anyInt());
        service.replaceForProject(1L, List.of(A));
        verify(mapper).attach(A, 1L, 0);
    }

    @Test void orderAndRemovalAreSavedAndStorageCleanupWaitsForCommit() throws Exception {
        when(mapper.findForProject(1L)).thenReturn(List.of(item(A, 1L), item(B, 1L)));
        when(mapper.lock(B)).thenReturn(item(B, 1L));
        TransactionSynchronizationManager.initSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(true);
        try {
            service.replaceForProject(1L, List.of(B));
            verify(mapper).attach(B, 1L, 0);
            verify(mapper).deleteAttached(A, 1L);
            verifyNoInteractions(storage);
            for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) sync.afterCommit();
            verify(storage).deleteAll(List.of(A));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
            TransactionSynchronizationManager.setActualTransactionActive(false);
        }
    }

    @Test void publicDownloadUsesPublishedProjectLookupAndAdminCanRetrievePending() throws Exception {
        when(mapper.findPublished(1L, A)).thenReturn(null);
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.download(1L, A, false));
        assertEquals(404, error.getStatusCode().value());
        verifyNoInteractions(storage);
        when(mapper.findPublished(2L, A)).thenReturn(item(A, 2L));
        when(storage.download(A, 9)).thenReturn(pdf().getBytes());
        assertArrayEquals(pdf().getBytes(), service.download(2L, A, false).bytes());
        when(mapper.find(B)).thenReturn(item(B, null));
        when(storage.download(B, 9)).thenReturn(pdf().getBytes());
        assertEquals("설명서.pdf", service.download(null, B, true).fileName());
    }

    @Test void removesOnlyPendingFilesAndNeverDeletesAClaimedObject() throws Exception {
        when(mapper.deletePending(A)).thenReturn(0);
        service.discardPending(A);
        verifyNoInteractions(storage);
        when(mapper.deletePending(B)).thenReturn(1);
        service.discardPending(B);
        verify(storage).delete(B);
    }

    private static BadSqlGrammarException missingTable() {
        return new BadSqlGrammarException("attachment", "SELECT", new SQLException("missing", "42S02", 1146));
    }
}
