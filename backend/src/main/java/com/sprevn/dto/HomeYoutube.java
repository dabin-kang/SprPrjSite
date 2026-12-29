package com.sprevn.dto;

import java.util.List;

/** Ordered video section settings. Only canonical YouTube video IDs are stored. */
public record HomeYoutube(String title, String description, String channelUrl, List<Video> videos) {
    public record Video(String id, String title, Boolean enabled) {}

    public static HomeYoutube defaults() {
        return new HomeYoutube("영상으로 만나는 말랑뮤즈",
                "말랑뮤즈의 작업과 이야기를 영상으로 만나보세요.",
                "https://www.youtube.com/@Bangmoon_bookstore",
                List.of(new Video("YUH_5Hgew44", "영상 01", true),
                        new Video("5zVFVevvXbQ", "영상 02", true),
                        new Video("fDubY-AAg0o", "영상 03", true)));
    }
}
