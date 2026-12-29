package com.sprevn.service;

import com.sprevn.entity.Project;
import com.sprevn.entity.ProjectCoverImage;
import com.sprevn.mapper.ProjectCoverImageMapper;
import com.sprevn.mapper.ProjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProjectCoverImageServiceTest {
    private static final String ID = "a1111111-1111-1111-1111-111111111111";
    private final ProjectMapper projects = mock(ProjectMapper.class);
    private final ProjectCoverImageMapper mapper = mock(ProjectCoverImageMapper.class);
    private final ProjectAttachmentStorage storage = mock(ProjectAttachmentStorage.class);
    private final ProjectCoverImageService service = new ProjectCoverImageService(projects, mapper, storage);
    private final Project project = Project.builder().projectId(5L).slug("ydimage").status(1).build();

    @BeforeEach void setup() { when(projects.findByProjectId(5L)).thenReturn(Optional.of(project)); }

    private byte[] image() throws IOException {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1600, 900, BufferedImage.TYPE_INT_RGB), "png", out);
        return out.toByteArray();
    }
    private MockMultipartFile file() throws IOException { return new MockMultipartFile("file", "1월 이미지.png", "image/png", image()); }
    private ProjectCoverImage existing() { return new ProjectCoverImage(ID, 5L, 2027, 1, "old.png", 10, 5, 1600, 900); }
    private BadSqlGrammarException missingTable() {
        return new BadSqlGrammarException("select", "SELECT", new SQLException("missing", "42S02", 1146));
    }

    @Test void preservesOriginalBytesCreatesReducedThumbnailAndProvisionsMissingTable() throws Exception {
        when(mapper.findMonth(5L, 2027, 1)).thenThrow(missingTable()).thenReturn(null);
        when(mapper.insert(any())).thenReturn(1);
        MockMultipartFile file = file();
        ProjectCoverImage saved = service.save(5L, 2027, 1, null, file);
        verify(mapper).createTableIfMissing();
        verify(storage).upload("cover/" + saved.getCoverId() + "/original", file.getBytes());
        var capture = org.mockito.ArgumentCaptor.forClass(byte[].class);
        verify(storage).upload(eq("cover/" + saved.getCoverId() + "/thumbnail"), capture.capture());
        BufferedImage thumbnail = ImageIO.read(new ByteArrayInputStream(capture.getValue()));
        assertEquals(640, thumbnail.getWidth());
        assertEquals(360, thumbnail.getHeight());
        assertEquals(1600, saved.getWidth());
        assertEquals(900, saved.getHeight());
        assertEquals("1월 이미지.png", saved.getFileName());
    }

    @Test void missingTableReadDoesNotCreateTable() {
        when(mapper.findAll(5L)).thenThrow(missingTable());
        assertEquals(List.of(), service.list(5L, false));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void validatesPeriodRealImageFormatAndSize() throws Exception {
        assertThrows(IllegalArgumentException.class, () -> service.save(5L, 2027, 13, null, file()));
        assertThrows(IllegalArgumentException.class, () -> service.save(5L, 1899, 1, null, file()));
        assertThrows(IllegalArgumentException.class, () -> service.save(5L, 2027, 1, null,
            new MockMultipartFile("file", "fake.png", "image/png", new byte[]{1,2})));
        assertThrows(IllegalArgumentException.class, () -> service.save(5L, 2027, 1, null,
            new MockMultipartFile("file", "big.png", "image/png", new byte[ProjectAttachmentStorage.MAX_BYTES+1])));
        verifyNoInteractions(mapper, storage);
    }

    @Test void requiresExplicitReplacementAndCleansOldObjectsOnlyAfterSuccess() throws Exception {
        when(mapper.findMonth(5L, 2027, 1)).thenReturn(existing());
        var conflict = assertThrows(ResponseStatusException.class, () -> service.save(5L, 2027, 1, null, file()));
        assertEquals(409, conflict.getStatusCode().value());
        verifyNoInteractions(storage);
        when(mapper.replace(any(), eq(ID))).thenReturn(1);
        ProjectCoverImage saved = service.save(5L, 2027, 1, ID, file());
        assertNotEquals(ID, saved.getCoverId());
        verify(mapper).replace(saved, ID);
        verify(storage).deleteAll(List.of("cover/"+ID+"/original", "cover/"+ID+"/thumbnail"));
    }

    @Test void duplicateMonthRaceCleansNewObjects() throws Exception {
        when(mapper.insert(any())).thenThrow(new DuplicateKeyException("race"));
        var e = assertThrows(ResponseStatusException.class, () -> service.save(5L, 2027, 1, null, file()));
        assertEquals(409, e.getStatusCode().value());
        verify(storage).deleteAll(argThat(paths -> paths.size() == 2 && paths.get(0).endsWith("/original")));
    }

    @Test void publicAccessIsLimitedToPublishedDedicatedProject() throws Exception {
        when(projects.findByProjectId(6L)).thenReturn(Optional.of(Project.builder().projectId(6L).slug("other").status(1).build()));
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> service.list(6L, false)).getStatusCode().value());
        project.setStatus(2);
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> service.download(5L, ID, false, false)).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> service.list(5L, false)).getStatusCode().value());
        verifyNoInteractions(mapper, storage);
        when(mapper.findAll(5L)).thenReturn(List.of(existing()));
        assertEquals(1, service.list(5L, true).size());
    }

    @Test void downloadAndDeletionAreScopedToProjectAndExactId() throws Exception {
        when(mapper.find(5L, ID)).thenReturn(existing());
        byte[] bytes = new byte[]{1,2,3};
        when(storage.download("cover/"+ID+"/original", 10)).thenReturn(bytes);
        when(storage.download("cover/"+ID+"/thumbnail", 5)).thenReturn(bytes);
        assertArrayEquals(bytes, service.download(5L, ID, false, false).bytes());
        assertArrayEquals(bytes, service.download(5L, ID, false, true).bytes());
        when(mapper.delete(5L, ID)).thenReturn(1);
        service.delete(5L, ID);
        verify(storage).deleteAll(List.of("cover/"+ID+"/original", "cover/"+ID+"/thumbnail"));
    }
}
