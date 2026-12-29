package com.sprevn.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeBanner;
import com.sprevn.mapper.HomeBannerMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class HomeBannerService {
    public static final int MAX_SLIDES = 10;
    private final HomeBannerMapper mapper;
    private final ObjectMapper objectMapper;

    public HomeBanner get(boolean publicView) {
        HomeBanner banner;
        try {
            String json = mapper.find();
            banner = json == null ? HomeBanner.defaults() : normalize(objectMapper.readValue(json, HomeBanner.class));
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            banner = HomeBanner.defaults();
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("메인 배너 설정을 읽지 못했습니다.", e);
        }
        return publicView
                ? new HomeBanner(banner.title(), banner.description(),
                    banner.slides().stream().filter(slide -> Boolean.TRUE.equals(slide.enabled())).toList())
                : banner;
    }

    public HomeBanner save(HomeBanner request) {
        HomeBanner banner = normalize(request);
        final String json;
        try {
            json = objectMapper.writeValueAsString(banner);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("메인 배너 설정을 저장할 수 없습니다.", e);
        }
        try {
            mapper.save(json);
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            try {
                mapper.createTableIfMissing();
                mapper.save(json);
            } catch (DataAccessException creationError) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "배너 저장용 테이블을 만들 수 없습니다. Railway에서 메인 배너 마이그레이션을 실행해 주세요.",
                    creationError);
            }
        }
        return banner;
    }

    private static boolean missingTable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql && (sql.getErrorCode() == 1146 || "42S02".equals(sql.getSQLState()))) {
                return true;
            }
            if (cause.getCause() == cause) break;
        }
        return false;
    }

    static HomeBanner normalize(HomeBanner banner) {
        if (banner == null || banner.slides() == null || banner.slides().size() > MAX_SLIDES) {
            throw new IllegalArgumentException("배너 미디어는 최대 10개까지 등록할 수 있습니다.");
        }
        String title = text(banner.title(), 100, "메인 제목");
        if (title.isBlank()) throw new IllegalArgumentException("메인 제목을 입력해 주세요.");
        String description = text(banner.description(), 500, "메인 문구");
        List<HomeBanner.Slide> slides = new ArrayList<>();
        for (HomeBanner.Slide s : banner.slides()) {
            if (s == null || s.type() == null || !Set.of("IMAGE", "GIF", "VIDEO").contains(s.type())
                    || s.source() == null || !Set.of("STORAGE", "URL").contains(s.source()) || s.enabled() == null) {
                throw new IllegalArgumentException("미디어 종류, 파일 위치, 공개 상태를 확인해 주세요.");
            }
            String path = text(s.mediaPath(), 2000, "미디어 경로");
            if (!validMediaPath(s.source(), path)) {
                throw new IllegalArgumentException("올바른 Supabase 파일 경로 또는 HTTPS 미디어 주소를 입력해 주세요.");
            }
            slides.add(new HomeBanner.Slide(s.type(), s.source(), path,
                text(s.alt(), 200, "대체 텍스트"), text(s.title(), 100, "슬라이드 제목"),
                text(s.description(), 500, "슬라이드 문구"), s.enabled()));
        }
        return new HomeBanner(title, description, List.copyOf(slides));
    }

    static boolean validMediaPath(String source, String path) {
        if (path.isBlank() || path.chars().anyMatch(Character::isISOControl) || path.contains("\\")) return false;
        if ("URL".equals(source)) {
            try {
                URI uri = URI.create(path);
                return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null;
            } catch (IllegalArgumentException e) {
                return false;
            }
        }
        if (path.startsWith("/") || path.contains(":") || path.contains("?") || path.contains("#") || path.contains("%")) return false;
        for (String part : path.split("/", -1)) {
            if (part.isBlank() || part.equals(".") || part.equals("..")) return false;
        }
        return true;
    }

    private static String text(String value, int max, String label) {
        String result = value == null ? "" : value.strip();
        if (result.length() > max || result.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t')) {
            throw new IllegalArgumentException(label + "은(는) 최대 " + max + "자까지 입력할 수 있습니다.");
        }
        return result;
    }
}
