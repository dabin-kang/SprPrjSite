package com.sprevn.controller;

import com.sprevn.dto.ApiResponse;
import com.sprevn.entity.Magazine;
import com.sprevn.security.CustomUserDetails;
import com.sprevn.service.MagazineService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/magazines")
@RequiredArgsConstructor
public class MagazineController {

    private final MagazineService magazineService;

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMagazines(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        List<Magazine> magazines = magazineService.getPublishedMagazines(page, size, category, year, month);
        int total = magazineService.getPublishedCount(category, year, month);
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "magazines", magazines,
                "total", total,
                "page", page,
                "size", size)));
    }

    @GetMapping("/years")
    public ResponseEntity<ApiResponse<List<Integer>>> getPublishedYears() {
        return ResponseEntity.ok(ApiResponse.success(magazineService.getPublishedYears()));
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getAdminMagazines(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "magazines", magazineService.getAllMagazines(page, size),
                "total", magazineService.getTotalCount(),
                "page", page,
                "size", size)));
    }

    @GetMapping("/admin/{magazineId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Magazine>> getAdminMagazine(@PathVariable Long magazineId) {
        return ResponseEntity.ok(ApiResponse.success(magazineService.getAdminMagazine(magazineId)));
    }

    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMyMagazines(
            @AuthenticationPrincipal CustomUserDetails principal,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        Long userId = principal.getUser().getUserId();
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "magazines", magazineService.getMyMagazines(userId, page, size),
                "total", magazineService.getMyMagazineCount(userId),
                "page", page,
                "size", size)));
    }

    @GetMapping("/mine/{magazineId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
    public ResponseEntity<ApiResponse<Magazine>> getMyMagazine(
            @PathVariable Long magazineId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.success(
                magazineService.getMyMagazine(magazineId, principal.getUser().getUserId())));
    }

    @GetMapping("/{magazineId}")
    public ResponseEntity<ApiResponse<Magazine>> getMagazine(@PathVariable Long magazineId) {
        return ResponseEntity.ok(ApiResponse.success(magazineService.getMagazine(magazineId)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
    public ResponseEntity<ApiResponse<Long>> createMagazine(
            @RequestBody Magazine magazine,
            @AuthenticationPrincipal CustomUserDetails principal) {
        Long magazineId = magazineService.createMagazine(magazine, principal.getUser().getUserId());
        return ResponseEntity.ok(ApiResponse.success("매거진이 등록되었습니다", magazineId));
    }

    @PutMapping("/{magazineId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
    public ResponseEntity<ApiResponse<Void>> updateMagazine(
            @PathVariable Long magazineId,
            @RequestBody Magazine magazine,
            @AuthenticationPrincipal CustomUserDetails principal) {
        magazine.setMagazineId(magazineId);
        boolean admin = principal.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        magazineService.updateMagazine(magazine, principal.getUser().getUserId(), admin);
        return ResponseEntity.ok(ApiResponse.success("매거진이 수정되었습니다", null));
    }

    @DeleteMapping("/{magazineId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
    public ResponseEntity<ApiResponse<Void>> deleteMagazine(
            @PathVariable Long magazineId,
            @AuthenticationPrincipal CustomUserDetails principal) {
        boolean admin = principal.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        magazineService.deleteMagazine(magazineId, principal.getUser().getUserId(), admin);
        return ResponseEntity.ok(ApiResponse.success("매거진이 삭제되었습니다", null));
    }
}
