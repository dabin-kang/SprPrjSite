package com.sprevn.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeBanner;
import com.sprevn.mapper.HomeBannerMapper;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class HomeBannerServiceTest {
    private final HomeBannerMapper mapper = mock(HomeBannerMapper.class);
    private final HomeBannerService service = new HomeBannerService(mapper, new ObjectMapper());
    private final HomeBanner.Slide image = new HomeBanner.Slide("IMAGE","STORAGE","spr_home/photo.jpg","사진","","",true);
    private final HomeBanner.Slide hidden = new HomeBanner.Slide("VIDEO","URL","https://example.com/video.mp4","영상","다른 제목","다른 문구",false);

    @Test void defaultsWhenNoSettingsWereSaved() {
        assertEquals(HomeBanner.defaults(), service.get(false));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void missingTableDoesNotBreakPublicPageOrCreateOnRead() {
        when(mapper.find()).thenThrow(missingTable());
        assertEquals(HomeBanner.defaults(), service.get(true));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void firstSaveCreatesOnlyMissingDedicatedTableAndRetries() {
        when(mapper.save(anyString())).thenThrow(missingTable()).thenReturn(1);
        HomeBanner banner = new HomeBanner("새 제목","새 문구",List.of(image, hidden));
        assertEquals(banner, service.save(banner));
        var order = inOrder(mapper);
        order.verify(mapper).save(anyString());
        order.verify(mapper).createTableIfMissing();
        order.verify(mapper).save(anyString());
    }

    @Test void existingTableSavesWithoutDdlAndPublicViewFiltersHiddenSlides() throws Exception {
        ObjectMapper json = new ObjectMapper();
        HomeBanner banner = new HomeBanner("변경","문구",List.of(hidden, image));
        when(mapper.save(anyString())).thenAnswer(call -> {
            when(mapper.find()).thenReturn(call.getArgument(0));
            return 1;
        });
        service.save(banner);
        assertEquals(banner, service.get(false));
        assertEquals(List.of(image), service.get(true).slides());
        assertEquals("변경", service.get(true).title());
        verify(mapper).save(json.writeValueAsString(banner));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void emptyListIsIntentionalNotDefault() throws Exception {
        HomeBanner banner = new HomeBanner("새 배너","", List.of());
        when(mapper.find()).thenReturn(new ObjectMapper().writeValueAsString(banner));
        assertEquals(banner, service.get(true));
    }

    @Test void noDdlOnUnrelatedDatabaseError() {
        when(mapper.save(anyString())).thenThrow(new DataAccessResourceFailureException("connection failure"));
        assertThrows(DataAccessResourceFailureException.class, () -> service.save(HomeBanner.defaults()));
        verify(mapper, never()).createTableIfMissing();
    }

    @Test void missingCreatePermissionReturnsActionableError() {
        when(mapper.save(anyString())).thenThrow(missingTable());
        doThrow(new DataAccessResourceFailureException("permission")).when(mapper).createTableIfMissing();
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.save(HomeBanner.defaults()));
        assertEquals(503, e.getStatusCode().value());
        assertTrue(e.getReason().contains("마이그레이션"));
    }

    @Test void rejectsUnsafeAndMalformedPaths() {
        for (String url : List.of("javascript:alert(1)", "http://example.com/a", "https://user:pass@example.com/a", "https:///bad")) {
            assertFalse(HomeBannerService.validMediaPath("URL", url));
        }
        for (String path : List.of("../private", "/root", "a/../b", "a/%2e%2e/b", "a\\b", "https://x", "a//b")) {
            assertFalse(HomeBannerService.validMediaPath("STORAGE", path));
        }
        assertTrue(HomeBannerService.validMediaPath("URL", "https://example.com/video.mp4?q=1"));
        assertTrue(HomeBannerService.validMediaPath("STORAGE", "spr_home/한글 사진(1).gif"));
    }

    @Test void rejectsMissingTitleInvalidSourceAndExcessSlides() {
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeBanner(" ", "", List.of(image))));
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeBanner("제목", "", List.of(
                new HomeBanner.Slide("VIDEO", "STORAGE", "../x", "", "", "", true)))));
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeBanner("제목", "", java.util.Collections.nCopies(11, image))));
        verify(mapper, never()).save(anyString());
    }

    private static BadSqlGrammarException missingTable() {
        return new BadSqlGrammarException("banner", "SELECT", new SQLException("missing table", "42S02", 1146));
    }
}
