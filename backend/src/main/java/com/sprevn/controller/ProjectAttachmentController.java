package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.entity.ProjectAttachment;
import com.sprevn.service.ProjectAttachmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/projects")
@RequiredArgsConstructor
public class ProjectAttachmentController {
    private final ProjectAttachmentService service;

    @PostMapping(value = "/admin/attachments/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ProjectAttachment>> upload(@RequestParam("file") MultipartFile file) {
        try { return ResponseEntity.ok(ApiResponse.success(service.upload(file))); }
        catch (IOException | InterruptedException e) { throw storageError(e); }
    }

    @DeleteMapping("/admin/attachments/{fileId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> discard(@PathVariable String fileId) {
        service.discardPending(fileId);
        return ResponseEntity.ok(ApiResponse.success("임시 첨부파일을 제거했습니다.", null));
    }

    @GetMapping("/admin/attachments/{fileId}/download")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> adminDownload(@PathVariable String fileId) {
        return download(null, fileId, true);
    }

    @GetMapping("/{projectId}/attachments/{fileId}/download")
    public ResponseEntity<byte[]> publicDownload(@PathVariable Long projectId, @PathVariable String fileId) {
        return download(projectId, fileId, false);
    }

    private ResponseEntity<byte[]> download(Long projectId, String fileId, boolean admin) {
        try {
            ProjectAttachmentService.Download file = service.download(projectId, fileId, admin);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM)
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(file.fileName(), StandardCharsets.UTF_8).build().toString())
                    .header("X-Content-Type-Options", "nosniff")
                    .cacheControl(CacheControl.noStore()).contentLength(file.bytes().length).body(file.bytes());
        } catch (IOException | InterruptedException e) { throw storageError(e); }
    }

    private ResponseStatusException storageError(Exception e) {
        if (e instanceof InterruptedException) Thread.currentThread().interrupt();
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "첨부파일 저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.", e);
    }
}
