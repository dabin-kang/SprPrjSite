package com.sprevn.controller;

import com.sprevn.config.SecurityConfig;
import com.sprevn.dto.HomeProjects;
import com.sprevn.security.CustomUserDetailsService;
import com.sprevn.service.HomeProjectsService;
import com.sprevn.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.util.List;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(HomeProjectsController.class)
@Import(SecurityConfig.class)
class HomeProjectsControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean HomeProjectsService service;
    @MockitoBean CustomUserDetailsService userDetailsService;
    @MockitoBean JwtUtil jwtUtil;
    private static final String BODY = "{\"automatic\":false,\"projectKeys\":[\"lantern-project\"]}";

    @Test void publicReadIsAnonymousAndNotCached() throws Exception {
        when(service.publicView()).thenReturn(new HomeProjects.View(List.of("lantern-project"),List.of()));
        mvc.perform(get("/home-projects")).andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
          .andExpect(jsonPath("$.data.projectKeys[0]").value("lantern-project"));
    }

    @Test void anonymousCannotManage() throws Exception {
        mvc.perform(get("/admin/home-projects")).andExpect(status().isForbidden());
        mvc.perform(put("/admin/home-projects").contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles="EDITOR") void editorCannotManage() throws Exception {
        mvc.perform(get("/admin/home-projects")).andExpect(status().isForbidden());
        mvc.perform(put("/admin/home-projects").contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles="ADMIN") void adminCanReadAndSave() throws Exception {
        when(service.get()).thenReturn(HomeProjects.defaults());
        var manual = new HomeProjects(false,List.of("lantern-project"));
        when(service.save(manual)).thenReturn(manual);
        mvc.perform(get("/admin/home-projects")).andExpect(status().isOk()).andExpect(jsonPath("$.data.automatic").value(true));
        mvc.perform(put("/admin/home-projects").contentType(MediaType.APPLICATION_JSON).content(BODY))
          .andExpect(status().isOk()).andExpect(jsonPath("$.data.projectKeys[0]").value("lantern-project"));
        verify(service).save(manual);
    }
}
