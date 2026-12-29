package com.sprevn.service;

import com.sprevn.entity.ProjectAttachment;
import com.sprevn.mapper.ProjectAttachmentMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.sql.SQLException;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProjectAttachmentService {
    public static final int MAX_FILES = 10;
    private final ProjectAttachmentMapper mapper;
    private final ProjectAttachmentStorage storage;

    public List<ProjectAttachment> forProject(Long projectId) {
        try { return mapper.findForProject(projectId); }
        catch (DataAccessException e) {
            if (missingTable(e)) return List.of();
            throw e;
        }
    }

    /** Pending uploads are not publicly visible; the project save claims their UUIDs. */
    public ProjectAttachment upload(MultipartFile file) throws IOException, InterruptedException {
        if (file == null || file.isEmpty() || file.getSize() > ProjectAttachmentStorage.MAX_BYTES) {
            throw new IllegalArgumentException("첨부파일은 1바이트 이상, 10MB 이하만 업로드할 수 있습니다.");
        }
        String name = validateFileName(file.getOriginalFilename());
        byte[] bytes = file.getBytes();
        validateFormat(name, bytes);
        String id = UUID.randomUUID().toString();
        // MySQL DDL commits implicitly. Only provision here, outside the project save transaction.
        try { mapper.find(id); }
        catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            try { mapper.createTableIfMissing(); }
            catch (DataAccessException creationError) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "첨부파일 테이블을 만들 수 없습니다. Railway에서 프로젝트 첨부파일 마이그레이션을 실행해 주세요.", creationError);
            }
        }
        storage.upload(id, bytes);
        ProjectAttachment attachment = new ProjectAttachment(id, null, name, bytes.length, 0);
        try { mapper.insertPending(attachment); }
        catch (RuntimeException e) { removeStorage(id); throw e; }
        return attachment;
    }

    /** Called inside ProjectService's transaction, never creates tables. */
    public void replaceForProject(Long projectId, List<String> ids) {
        if (ids == null) return; // Old API clients must not remove existing attachments.
        if (ids.size() > MAX_FILES || new HashSet<>(ids).size() != ids.size()) {
            throw new IllegalArgumentException("첨부파일은 중복 없이 최대 10개까지 등록할 수 있습니다.");
        }
        for (String id : ids) validateId(id);
        List<ProjectAttachment> previous = forProject(projectId);
        // Lock and validate all references before altering attachment rows.
        for (String id : ids.stream().sorted().toList()) {
            ProjectAttachment item = mapper.lock(id);
            if (item == null || (item.getProjectId() != null && !projectId.equals(item.getProjectId()))) {
                throw new IllegalArgumentException("첨부파일을 찾을 수 없거나 다른 프로젝트에 연결된 파일입니다.");
            }
        }
        for (int i = 0; i < ids.size(); i++) mapper.attach(ids.get(i), projectId, i);
        List<ProjectAttachment> removed = previous.stream().filter(item -> !ids.contains(item.getFileId())).toList();
        for (ProjectAttachment item : removed) mapper.deleteAttached(item.getFileId(), projectId);
        deleteStorageAfterCommit(removed);
    }

    public void discardPending(String fileId) {
        validateId(fileId);
        try {
            if (mapper.deletePending(fileId) > 0) removeStorage(fileId);
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
        }
    }

    public Download download(Long projectId, String fileId, boolean admin) throws IOException, InterruptedException {
        validateId(fileId);
        ProjectAttachment file;
        try { file = admin ? mapper.find(fileId) : mapper.findPublished(projectId, fileId); }
        catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            file = null;
        }
        if (file == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "다운로드할 첨부파일을 찾을 수 없습니다.");
        return new Download(file.getFileName(), storage.download(fileId, file.getSizeBytes()));
    }

    public record Download(String fileName, byte[] bytes) {}

    public void deleteStorageAfterCommit(List<ProjectAttachment> files) {
        if (files == null || files.isEmpty()) return;
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { removeStorageBatch(files); }
            });
        } else {
            removeStorageBatch(files);
        }
    }

    private void removeStorageBatch(List<ProjectAttachment> files) {
        List<String> ids = files.stream().map(ProjectAttachment::getFileId).toList();
        try { storage.deleteAll(ids); }
        catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            log.warn("첨부파일 저장소 정리가 필요합니다: {}", ids);
        }
    }

    private void removeStorage(String id) {
        try { storage.delete(id); }
        catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            log.warn("첨부파일 저장소 정리가 필요합니다: {}", id);
        }
    }

    private static void validateId(String id) {
        if (id == null || !id.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
            throw new IllegalArgumentException("올바르지 않은 첨부파일 ID입니다.");
        }
    }

    static String validateFileName(String original) {
        if (original == null) throw new IllegalArgumentException("첨부파일 이름을 확인해 주세요.");
        String name = original.strip();
        if (name.length() > 200 || name.isBlank() || name.contains("/") || name.contains("\\") ||
                name.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException("올바른 파일 이름을 사용해 주세요 (200자 이내).");
        }
        return name;
    }

    static void validateFormat(String name, byte[] bytes) {
        if (bytes.length == 0 || bytes.length > ProjectAttachmentStorage.MAX_BYTES) throw new IllegalArgumentException("첨부파일 크기를 확인해 주세요.");
        String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        boolean match = name.lastIndexOf('.') > 0 && switch (extension) {
            case "pdf" -> starts(bytes, 0, '%', 'P', 'D', 'F', '-');
            case "docx", "xlsx", "pptx", "hwpx", "zip" -> starts(bytes, 0, 'P', 'K', 3, 4) || starts(bytes, 0, 'P', 'K', 5, 6);
            case "hwp", "doc", "xls", "ppt" -> starts(bytes, 0, 0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
            case "txt", "csv" -> isText(bytes);
            case "jpg", "jpeg" -> starts(bytes, 0, 0xff, 0xd8, 0xff);
            case "png" -> starts(bytes, 0, 0x89, 'P', 'N', 'G', 13, 10, 26, 10);
            case "webp" -> starts(bytes, 0, 'R', 'I', 'F', 'F') && starts(bytes, 8, 'W', 'E', 'B', 'P');
            default -> false;
        };
        if (!match) throw new IllegalArgumentException("지원하지 않는 파일 또는 실제 형식이 확장자와 일치하지 않는 파일입니다.");
    }

    private static boolean isText(byte[] bytes) {
        for (byte value : bytes) {
            int b = value & 0xff;
            if ((b < 32 && b != '\t' && b != '\n' && b != '\r') || b == 127) return false;
        }
        return true;
    }

    private static boolean starts(byte[] bytes, int offset, int... signature) {
        if (bytes.length < offset + signature.length) return false;
        for (int i = 0; i < signature.length; i++) if ((bytes[offset + i] & 0xff) != signature[i]) return false;
        return true;
    }

    private static boolean missingTable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql && (sql.getErrorCode() == 1146 || "42S02".equals(sql.getSQLState()))) return true;
            if (cause.getCause() == cause) break;
        }
        return false;
    }
}
