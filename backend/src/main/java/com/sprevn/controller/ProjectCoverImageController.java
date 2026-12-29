package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.entity.Project;
import com.sprevn.entity.ProjectCoverImage;
import com.sprevn.service.ProjectCoverImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/projects")
@RequiredArgsConstructor
public class ProjectCoverImageController {
    private final ProjectCoverImageService service;

    @GetMapping("/admin/cover-images/project")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Project> project() { return ApiResponse.success(service.archiveProject()); }

    @GetMapping("/{projectId}/cover-images")
    public ApiResponse<List<ProjectCoverImage>> list(@PathVariable Long projectId) {
        return ApiResponse.success(service.list(projectId, false));
    }

    @GetMapping("/admin/{projectId}/cover-images")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<ProjectCoverImage>> adminList(@PathVariable Long projectId) {
        return ApiResponse.success(service.list(projectId, true));
    }

    @PostMapping(value = "/admin/{projectId}/cover-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ProjectCoverImage> save(@PathVariable Long projectId, @RequestParam int year,
            @RequestParam int month, @RequestParam(required = false) String previousId,
            @RequestParam("file") MultipartFile file) {
        try { return ApiResponse.success(service.save(projectId, year, month, previousId, file)); }
        catch (IOException | InterruptedException e) { throw storageError(e); }
    }

    @DeleteMapping("/admin/{projectId}/cover-images/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long projectId, @PathVariable String id) {
        service.delete(projectId, id);
        return ApiResponse.success("이미지를 삭제했습니다.", null);
    }

    @GetMapping("/{projectId}/cover-images/{id}/thumbnail")
    public ResponseEntity<byte[]> preview(@PathVariable Long projectId, @PathVariable String id) {
        return file(projectId, id, false, true);
    }

    @GetMapping("/{projectId}/cover-images/{id}/download")
    public ResponseEntity<byte[]> download(@PathVariable Long projectId, @PathVariable String id) {
        return file(projectId, id, false, false);
    }

    @GetMapping("/admin/{projectId}/cover-images/{id}/thumbnail")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> adminPreview(@PathVariable Long projectId, @PathVariable String id) {
        return file(projectId, id, true, true);
    }

    @GetMapping("/admin/{projectId}/cover-images/{id}/download")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> adminDownload(@PathVariable Long projectId, @PathVariable String id) {
        return file(projectId, id, true, false);
    }

    private ResponseEntity<byte[]> file(Long projectId, String id, boolean admin, boolean thumbnail) {
        try {
            var file = service.download(projectId, id, admin, thumbnail);
            var response = ResponseEntity.ok().contentType(thumbnail ? MediaType.IMAGE_JPEG : MediaType.APPLICATION_OCTET_STREAM)
                .cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff").contentLength(file.bytes().length);
            if (!thumbnail) response.header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(file.fileName(), StandardCharsets.UTF_8).build().toString());
            return response.body(file.bytes());
        } catch (IOException | InterruptedException e) { throw storageError(e); }
    }

    private ResponseStatusException storageError(Exception e) {
        if (e instanceof InterruptedException) Thread.currentThread().interrupt();
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "이미지 저장소에 연결하지 못했습니다. 다시 시도해 주세요.", e);
    }
}
