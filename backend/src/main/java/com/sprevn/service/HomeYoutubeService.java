package com.sprevn.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeYoutube;
import com.sprevn.mapper.HomeYoutubeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class HomeYoutubeService {
    static final int MAX_VIDEOS = 12;
    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final Set<String> CHANNEL_HOSTS = Set.of("youtube.com", "www.youtube.com", "m.youtube.com");
    private final HomeYoutubeMapper mapper;
    private final ObjectMapper objectMapper;

    public HomeYoutube get(boolean publicView) {
        HomeYoutube settings;
        try {
            String json = mapper.find();
            settings = json == null ? HomeYoutube.defaults() : normalize(objectMapper.readValue(json, HomeYoutube.class));
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            settings = HomeYoutube.defaults();
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("유튜브 영상 설정을 읽지 못했습니다.", e);
        }
        return publicView ? new HomeYoutube(settings.title(), settings.description(), settings.channelUrl(),
                settings.videos().stream().filter(v -> Boolean.TRUE.equals(v.enabled())).toList()) : settings;
    }

    public HomeYoutube save(HomeYoutube request) {
        HomeYoutube settings = normalize(request);
        final String json;
        try {
            json = objectMapper.writeValueAsString(settings);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("유튜브 영상 설정을 저장하지 못했습니다.", e);
        }
        try {
            mapper.save(json);
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            try {
                mapper.createTableIfMissing();
            } catch (DataAccessException creationError) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "유튜브 영상 테이블을 만들 수 없습니다. Railway에서 유튜브 마이그레이션을 실행해 주세요.", creationError);
            }
            mapper.save(json);
        }
        return settings;
    }

    private static boolean missingTable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql && (sql.getErrorCode() == 1146 || "42S02".equals(sql.getSQLState()))) return true;
            if (cause.getCause() == cause) break;
        }
        return false;
    }

    static HomeYoutube normalize(HomeYoutube settings) {
        if (settings == null || settings.videos() == null || settings.videos().size() > MAX_VIDEOS) {
            throw new IllegalArgumentException("영상은 최대 12개까지 등록할 수 있습니다.");
        }
        String title = text(settings.title(), 100, "영역 제목", true);
        String description = text(settings.description(), 300, "영역 설명", false);
        String channelUrl = text(settings.channelUrl(), 500, "채널 주소", false);
        if (!channelUrl.isEmpty() && !validChannel(channelUrl)) {
            throw new IllegalArgumentException("올바른 HTTPS 유튜브 채널 주소를 입력해 주세요.");
        }
        List<HomeYoutube.Video> videos = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (HomeYoutube.Video video : settings.videos()) {
            if (video == null || video.id() == null || !VIDEO_ID.matcher(video.id()).matches() || video.enabled() == null) {
                throw new IllegalArgumentException("유튜브 영상 주소와 공개 상태를 확인해 주세요.");
            }
            if (!seen.add(video.id())) throw new IllegalArgumentException("같은 영상은 한 번만 등록할 수 있습니다.");
            videos.add(new HomeYoutube.Video(video.id(), text(video.title(), 150, "영상 제목", true), video.enabled()));
        }
        return new HomeYoutube(title, description, channelUrl, List.copyOf(videos));
    }

    static boolean validChannel(String value) {
        try {
            URI uri = URI.create(value);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null ||
                    !CHANNEL_HOSTS.contains(uri.getHost().toLowerCase(Locale.ROOT)) ||
                    uri.getUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
            String path = uri.getPath();
            return path != null && path.matches("/(?:@[^/\\s]+|(?:channel|c|user)/[^/\\s]+)/?");
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static String text(String value, int max, String label, boolean required) {
        String result = value == null ? "" : value.strip();
        if (required && result.isBlank()) throw new IllegalArgumentException(label + "을(를) 입력해 주세요.");
        if (result.length() > max || result.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException(label + "은(는) 최대 " + max + "자까지 입력할 수 있습니다.");
        }
        return result;
    }
}
