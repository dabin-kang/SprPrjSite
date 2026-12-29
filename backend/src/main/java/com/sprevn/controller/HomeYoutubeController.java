package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.dto.HomeYoutube;
import com.sprevn.service.HomeYoutubeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class HomeYoutubeController {
    private final HomeYoutubeService service;

    @GetMapping("/home-youtube")
    public ResponseEntity<ApiResponse<HomeYoutube>> publicVideos() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.get(true)));
    }

    @GetMapping("/admin/home-youtube")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeYoutube>> adminVideos() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.get(false)));
    }

    @PutMapping("/admin/home-youtube")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeYoutube>> save(@RequestBody HomeYoutube settings) {
        return ResponseEntity.ok(ApiResponse.success("유튜브 영상 설정이 저장되었습니다.", service.save(settings)));
    }
}
