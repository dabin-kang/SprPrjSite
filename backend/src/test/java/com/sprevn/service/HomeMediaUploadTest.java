package com.sprevn.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.junit.jupiter.api.Assertions.*;

class HomeMediaUploadTest {
    @Test void acceptsGifAndVideoHeaders() throws Exception {
        assertEquals("GIF", SupabaseStorageService.validateHomeMedia(new MockMultipartFile("file", "photo.gif", "image/gif", "GIF89a".getBytes())).type());
        assertEquals("VIDEO", SupabaseStorageService.validateHomeMedia(new MockMultipartFile("file", "video.mp4", "video/mp4",
            new byte[]{0, 0, 0, 24, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'})).type());
        assertEquals("VIDEO", SupabaseStorageService.validateHomeMedia(new MockMultipartFile("file", "video.webm", "video/webm",
            new byte[]{0x1a, 0x45, (byte)0xdf, (byte)0xa3})).type());
    }

    @Test void rejectsMismatchedContentOrSvg() {
        assertThrows(IllegalArgumentException.class, () -> SupabaseStorageService.validateHomeMedia(
            new MockMultipartFile("file", "fake.gif", "image/gif", "<html>fake</html>".getBytes())));
        assertThrows(IllegalArgumentException.class, () -> SupabaseStorageService.validateHomeMedia(
            new MockMultipartFile("file", "x.svg", "image/svg+xml", "<svg/>".getBytes())));
    }

    @Test void rejectsOversizedImages() {
        assertThrows(IllegalArgumentException.class, () -> SupabaseStorageService.validateHomeMedia(
            new MockMultipartFile("file", "large.png", "image/png", new byte[5 * 1024 * 1024 + 1])));
    }
}
