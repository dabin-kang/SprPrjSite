package com.sprevn.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeYoutube;
import com.sprevn.mapper.HomeYoutubeMapper;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class HomeYoutubeServiceTest {
    private final HomeYoutubeMapper mapper = mock(HomeYoutubeMapper.class);
    private final ObjectMapper json = new ObjectMapper();
    private final HomeYoutubeService service = new HomeYoutubeService(mapper, json);
    private final HomeYoutube.Video first = new HomeYoutube.Video("5zVFVevvXbQ", "공개 영상", true);
    private final HomeYoutube.Video hidden = new HomeYoutube.Video("YUH_5Hgew44", "비공개", false);
    private final HomeYoutube.Video last = new HomeYoutube.Video("fDubY-AAg0o", "마지막", true);

    @Test void noRowAndMissingTableKeepExistingVideosWithoutDdl() {
        assertEquals(HomeYoutube.defaults(), service.get(true));
        when(mapper.find()).thenThrow(missingTable());
        assertEquals(HomeYoutube.defaults(), service.get(false));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void savesOrderedSettingsAndFiltersHiddenVideosForPublicOnly() {
        AtomicReference<String> stored = new AtomicReference<>();
        when(mapper.find()).thenAnswer(call -> stored.get());
        when(mapper.save(anyString())).thenAnswer(call -> { stored.set(call.getArgument(0)); return 1; });
        HomeYoutube settings = new HomeYoutube(" 새로운 영상 ", "설명", "https://www.youtube.com/@새로운채널",
                List.of(last, hidden, first));
        HomeYoutube saved = service.save(settings);
        assertEquals("새로운 영상", saved.title());
        assertEquals(saved, service.get(false));
        assertEquals(List.of(last, first), service.get(true).videos());
        assertEquals("https://www.youtube.com/@새로운채널", service.get(true).channelUrl());
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void emptySavedListDoesNotRestoreDefaults() throws Exception {
        HomeYoutube empty = new HomeYoutube("영상", "", "", List.of());
        when(mapper.find()).thenReturn(json.writeValueAsString(empty));
        assertEquals(empty, service.get(true));
    }

    @Test void firstSaveCreatesMissingDedicatedTableAndRetries() {
        when(mapper.save(anyString())).thenThrow(missingTable()).thenReturn(1);
        assertEquals(HomeYoutube.defaults(), service.save(HomeYoutube.defaults()));
        var order = inOrder(mapper);
        order.verify(mapper).save(anyString());
        order.verify(mapper).createTableIfMissing();
        order.verify(mapper).save(anyString());
    }

    @Test void unrelatedDatabaseErrorDoesNotCreateTable() {
        when(mapper.save(anyString())).thenThrow(new DataAccessResourceFailureException("connection"));
        assertThrows(DataAccessResourceFailureException.class, () -> service.save(HomeYoutube.defaults()));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void missingCreatePermissionReturns503() {
        when(mapper.save(anyString())).thenThrow(missingTable());
        doThrow(new DataAccessResourceFailureException("permission")).when(mapper).createTableIfMissing();
        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.save(HomeYoutube.defaults()));
        assertEquals(503, error.getStatusCode().value());
        assertTrue(error.getReason().contains("마이그레이션"));
    }

    @Test void rejectsBadIdsDuplicateIdsBlankTitlesNullVisibilityAndTooManyVideos() {
        for (HomeYoutube.Video bad : List.of(new HomeYoutube.Video("https://evil.test", "영상", true),
                new HomeYoutube.Video(first.id(), "", true), new HomeYoutube.Video(first.id(), "영상", null))) {
            assertThrows(IllegalArgumentException.class, () -> service.save(new HomeYoutube("영상", "", "", List.of(bad))));
        }
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeYoutube("", "", "", List.of(first))));
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeYoutube("영상", "", "", List.of(first, first))));
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeYoutube("영상", "", "", Collections.nCopies(13, first))));
        verify(mapper, never()).save(anyString());
    }

    @Test void channelLinkMustBeAnHttpsYoutubeChannelNotAnArbitraryWebsite() {
        for (String bad : List.of("http://youtube.com/@abc", "https://youtube.com.evil.test/@abc",
                "https://evil.test/@abc", "https://person@youtube.com/@abc", "https://youtube.com/watch?v=abc",
                "https://youtube.com:444/@abc", "javascript:alert(1)", "https://youtube.com/@abc%2fredirect")) {
            assertFalse(HomeYoutubeService.validChannel(bad), bad);
        }
        assertTrue(HomeYoutubeService.validChannel("https://www.youtube.com/@새로운채널"));
        assertTrue(HomeYoutubeService.validChannel("https://youtube.com/channel/UCabc"));
        assertTrue(HomeYoutubeService.validChannel("https://www.youtube.com/c/abc/"));
    }

    private static BadSqlGrammarException missingTable() {
        return new BadSqlGrammarException("youtube", "SELECT", new SQLException("missing table", "42S02", 1146));
    }
}
