package com.sprevn.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.config.SecurityConfig;
import com.sprevn.dto.HomeYoutube;
import com.sprevn.security.CustomUserDetailsService;
import com.sprevn.service.HomeYoutubeService;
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

@WebMvcTest(HomeYoutubeController.class)
@Import(SecurityConfig.class)
class HomeYoutubeControllerTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockitoBean HomeYoutubeService service;
    @MockitoBean CustomUserDetailsService userDetailsService;
    @MockitoBean JwtUtil jwtUtil;

    @Test void publicReadNeedsNoAuthentication() throws Exception {
        when(service.get(true)).thenReturn(HomeYoutube.defaults());
        mvc.perform(get("/home-youtube")).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.videos.length()").value(3));
    }

    @Test void anonymousCannotManage() throws Exception {
        mvc.perform(get("/admin/home-youtube")).andExpect(status().isForbidden());
        mvc.perform(put("/admin/home-youtube").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(HomeYoutube.defaults()))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles = "EDITOR") void editorCannotManage() throws Exception {
        mvc.perform(get("/admin/home-youtube")).andExpect(status().isForbidden());
        mvc.perform(put("/admin/home-youtube").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(HomeYoutube.defaults()))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles = "ADMIN") void adminCanReadAndSave() throws Exception {
        when(service.get(false)).thenReturn(HomeYoutube.defaults());
        when(service.save(any(HomeYoutube.class))).thenAnswer(call -> call.getArgument(0));
        mvc.perform(get("/admin/home-youtube")).andExpect(status().isOk());
        mvc.perform(put("/admin/home-youtube").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(HomeYoutube.defaults()))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.videos[0].id").value("YUH_5Hgew44"));
        verify(service).save(HomeYoutube.defaults());
    }
}
