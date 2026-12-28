package com.sprevn.service;

import com.sprevn.entity.Magazine;
import com.sprevn.mapper.MagazineMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MagazineService {

    private final MagazineMapper magazineMapper;

    private int getOffset(int page, int size) {
        if (page < 1 || size < 1 || size > 100) {
            throw new IllegalArgumentException("페이지는 1 이상, 페이지 크기는 1~100이어야 합니다.");
        }
        return (page - 1) * size;
    }

    public List<Magazine> getAllMagazines(int page, int size) {
        return magazineMapper.findAll(getOffset(page, size), size);
    }

    public List<Magazine> getPublishedMagazines(int page, int size, String category, Integer year, Integer month) {
        validateDateFilter(year, month);
        return magazineMapper.findPublishedFiltered(
                category, year, month, getOffset(page, size), size);
    }

    public List<Integer> getPublishedYears() {
        return magazineMapper.findPublishedYears();
    }

    public void validateDateFilter(Integer year, Integer month) {
        if (year != null && (year < 1900 || year > 2200)) {
            throw new IllegalArgumentException("올바른 연도를 선택해 주세요.");
        }
        if (month != null && (month < 1 || month > 12)) {
            throw new IllegalArgumentException("월은 1~12 사이로 선택해 주세요.");
        }
    }

    public int getTotalCount() {
        return magazineMapper.countAll();
    }

    public List<Magazine> getMyMagazines(Long userId, int page, int size) {
        return magazineMapper.findByCreator(userId, getOffset(page, size), size);
    }

    public int getMyMagazineCount(Long userId) {
        return magazineMapper.countByCreator(userId);
    }

    public Magazine getMyMagazine(Long magazineId, Long userId) {
        return magazineMapper.findByMagazineIdAndCreator(magazineId, userId)
                .orElseThrow(() -> new IllegalArgumentException("본인이 작성한 매거진을 찾을 수 없습니다."));
    }

    public int getPublishedCount(String category, Integer year, Integer month) {
        validateDateFilter(year, month);
        return magazineMapper.countPublishedFiltered(category, year, month);
    }

    public Magazine getMagazine(Long magazineId) {
        Magazine magazine = magazineMapper.findByMagazineId(magazineId)
                .orElseThrow(() -> new IllegalArgumentException("매거진을 찾을 수 없습니다"));
        if (!Integer.valueOf(1).equals(magazine.getStatus())) {
            throw new IllegalArgumentException("공개된 매거진이 아닙니다.");
        }
        magazineMapper.increaseViewCount(magazineId);
        return magazine;
    }

    public Magazine getAdminMagazine(Long magazineId) {
        return magazineMapper.findByMagazineId(magazineId)
                .orElseThrow(() -> new IllegalArgumentException("매거진을 찾을 수 없습니다"));
    }

    public List<Magazine> getMagazinesByCategory(String category, int page, int size) {
        return magazineMapper.findByCategory(category, getOffset(page, size), size);
    }

    public Long createMagazine(Magazine magazine, Long creatorId) {
        validate(magazine);
        if (magazine.getMagazineDate() == null) {
            magazine.setMagazineDate(LocalDate.now());
        }
        magazine.setCreatedBy(creatorId);
        int inserted = magazineMapper.insert(magazine);
        if (inserted != 1 || magazine.getMagazineId() == null) {
            throw new IllegalStateException("매거진 등록 결과 ID를 확인할 수 없습니다.");
        }
        return magazine.getMagazineId();
    }

    public void updateMagazine(Magazine magazine, Long userId, boolean admin) {
        if (admin) {
            getAdminMagazine(magazine.getMagazineId());
            validate(magazine);
            magazineMapper.update(magazine);
            return;
        }
        getMyMagazine(magazine.getMagazineId(), userId);
        validate(magazine);
        magazine.setCreatedBy(userId);
        if (magazineMapper.updateOwned(magazine) != 1) {
            throw new IllegalArgumentException("본인이 작성한 매거진만 수정할 수 있습니다.");
        }
    }

    public void deleteMagazine(Long magazineId, Long userId, boolean admin) {
        if (admin) {
            getAdminMagazine(magazineId);
            magazineMapper.delete(magazineId);
            return;
        }
        if (magazineMapper.deleteOwned(magazineId, userId) != 1) {
            throw new IllegalArgumentException("본인이 작성한 매거진만 삭제할 수 있습니다.");
        }
    }

    private void validate(Magazine magazine) {
        if (magazine.getTitle() == null || magazine.getTitle().isBlank()) {
            throw new IllegalArgumentException("매거진 제목을 입력해 주세요.");
        }
        if (magazine.getMagazineDate() == null) {
            magazine.setMagazineDate(LocalDate.now());
        }
        if (magazine.getTitle().length() > 200) {
            throw new IllegalArgumentException("매거진 제목은 200자 이내로 입력해 주세요.");
        }
        if (magazine.getCategory() != null && magazine.getCategory().length() > 100) {
            throw new IllegalArgumentException("카테고리는 100자 이내로 입력해 주세요.");
        }
        if (magazine.getThumbnail() != null && magazine.getThumbnail().length() > 500) {
            throw new IllegalArgumentException("썸네일 주소는 500자 이내로 입력해 주세요.");
        }
        if (magazine.getStatus() == null) {
            magazine.setStatus(0);
        }
        if (magazine.getStatus() != 0 && magazine.getStatus() != 1) {
            throw new IllegalArgumentException("매거진 상태는 0(비공개) 또는 1(공개)이어야 합니다.");
        }
    }
}
