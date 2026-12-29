package com.sprevn.dto;

import java.util.List;

/** One atomic document containing the home page headline and ordered media. */
public record HomeBanner(String title, String description, List<Slide> slides) {
    public record Slide(String type, String source, String mediaPath, String alt,
                        String title, String description, Boolean enabled) {}

    public static HomeBanner defaults() {
        return new HomeBanner("말랑뮤즈.", "창의적인 아이디어와 이야기를\n새로운 경험으로 만들어갑니다.",
                List.of(
                    new Slide("IMAGE", "STORAGE", "KakaoTalk_2026_bs.jpg", "말랑뮤즈 메인 사진 1", "", "", true),
                    new Slide("IMAGE", "STORAGE", "spr_home/captured-image-1749302385996.jpg", "말랑뮤즈 메인 사진 2", "", "", true),
                    new Slide("IMAGE", "STORAGE", "20260927_215436(0).jpg", "말랑뮤즈 메인 사진 3", "", "", true)
                ));
    }
}
