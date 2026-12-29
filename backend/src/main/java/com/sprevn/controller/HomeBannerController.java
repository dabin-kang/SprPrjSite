package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.dto.HomeBanner;
import com.sprevn.service.HomeBannerService;
import com.sprevn.service.SupabaseStorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@Slf4j
@RestController
@RequiredArgsConstructor
public class HomeBannerController {
    private final HomeBannerService bannerService;
    private final SupabaseStorageService storageService;

    @GetMapping("/home-banner")
    public ResponseEntity<ApiResponse<HomeBanner>> publicBanner() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(bannerService.get(true)));
    }

    @GetMapping("/admin/home-banner")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeBanner>> adminBanner() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(bannerService.get(false)));
    }

    @PutMapping("/admin/home-banner")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeBanner>> save(@RequestBody HomeBanner banner) {
        return ResponseEntity.ok(ApiResponse.success("메인 배너가 저장되었습니다.", bannerService.save(banner)));
    }

    @PostMapping(value = "/admin/home-banner/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, String>>> upload(@RequestParam("file") MultipartFile file) {
        try {
            return ResponseEntity.ok(ApiResponse.success(storageService.uploadHomeMedia(file)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(ApiResponse.error(e.getMessage()));
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            log.error("메인 배너 미디어 업로드 실패", e);
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(ApiResponse.error("미디어 업로드에 실패했습니다. 저장소 설정과 파일 용량을 확인해 주세요."));
        }
    }
}
