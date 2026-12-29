package com.sprevn.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.config.SecurityConfig;
import com.sprevn.dto.HomeBanner;
import com.sprevn.security.CustomUserDetailsService;
import com.sprevn.service.HomeBannerService;
import com.sprevn.service.SupabaseStorageService;
import com.sprevn.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(HomeBannerController.class)
@Import(SecurityConfig.class)
class HomeBannerControllerTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean HomeBannerService bannerService;
    @MockitoBean SupabaseStorageService storage;
    @MockitoBean CustomUserDetailsService userDetailsService;
    @MockitoBean JwtUtil jwtUtil;

    @Test void publicReadWithoutAuthentication() throws Exception {
        when(bannerService.get(true)).thenReturn(HomeBanner.defaults());
        mvc.perform(get("/home-banner")).andExpect(status().isOk()).andExpect(jsonPath("$.data.slides.length()").value(3));
    }

    @Test void anonymousCannotManage() throws Exception {
        mvc.perform(get("/admin/home-banner")).andExpect(status().isForbidden());
        verifyNoInteractions(bannerService);
    }

    @Test @WithMockUser(roles = "EDITOR") void editorCannotChangeBanner() throws Exception {
        mvc.perform(put("/admin/home-banner").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(HomeBanner.defaults()))).andExpect(status().isForbidden());
        mvc.perform(multipart("/admin/home-banner/upload").file("file", "test".getBytes())).andExpect(status().isForbidden());
        verifyNoInteractions(bannerService, storage);
    }

    @Test @WithMockUser(roles = "ADMIN") void administratorCanReadAndSave() throws Exception {
        when(bannerService.get(false)).thenReturn(HomeBanner.defaults());
        when(bannerService.save(any(HomeBanner.class))).thenAnswer(c -> c.getArgument(0));
        mvc.perform(get("/admin/home-banner")).andExpect(status().isOk());
        mvc.perform(put("/admin/home-banner").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(HomeBanner.defaults()))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("말랑뮤즈."));
        verify(bannerService).save(HomeBanner.defaults());
    }
}
