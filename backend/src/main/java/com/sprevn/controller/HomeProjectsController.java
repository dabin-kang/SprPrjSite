package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.dto.HomeProjects;
import com.sprevn.service.HomeProjectsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class HomeProjectsController {
    private final HomeProjectsService service;

    @GetMapping("/home-projects")
    public ResponseEntity<ApiResponse<HomeProjects.View>> publicProjects() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.publicView()));
    }

    @GetMapping("/admin/home-projects")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeProjects>> adminProjects() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.get()));
    }

    @PutMapping("/admin/home-projects")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<HomeProjects>> save(@RequestBody HomeProjects request) {
        return ResponseEntity.ok(ApiResponse.success("메인 프로젝트 설정을 저장했습니다.", service.save(request)));
    }
}
