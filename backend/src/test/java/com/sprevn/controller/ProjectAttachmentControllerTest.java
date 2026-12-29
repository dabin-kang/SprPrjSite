package com.sprevn.controller;

import com.sprevn.config.SecurityConfig;
import com.sprevn.entity.ProjectAttachment;
import com.sprevn.security.CustomUserDetailsService;
import com.sprevn.service.ProjectAttachmentService;
import com.sprevn.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ProjectAttachmentController.class)
@Import(SecurityConfig.class)
class ProjectAttachmentControllerTest {
    static final String ID = "a1111111-1111-1111-1111-111111111111";
    static final String ADMIN = "/projects/admin/attachments/";
    @Autowired MockMvc mvc;
    @MockitoBean ProjectAttachmentService service;
    @MockitoBean JwtUtil jwtUtil;
    @MockitoBean CustomUserDetailsService users;

    @Test void anonymousCannotUploadPreviewOrDiscard() throws Exception {
        mvc.perform(multipart(ADMIN + "upload").file(new MockMultipartFile("file", "a.pdf", "application/pdf", new byte[]{1}))).andExpect(status().isForbidden());
        mvc.perform(get(ADMIN + ID + "/download")).andExpect(status().isForbidden());
        mvc.perform(delete(ADMIN + ID)).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles = "EDITOR") void editorCannotManageProjectAttachments() throws Exception {
        mvc.perform(multipart(ADMIN + "upload").file("file", new byte[]{1})).andExpect(status().isForbidden());
        mvc.perform(get(ADMIN + ID + "/download")).andExpect(status().isForbidden());
        mvc.perform(delete(ADMIN + ID)).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles = "ADMIN") void adminUploadsPreviewsAndDiscards() throws Exception {
        when(service.upload(any())).thenReturn(new ProjectAttachment(ID, null, "자료.pdf", 1, 0));
        when(service.download(null, ID, true)).thenReturn(new ProjectAttachmentService.Download("자료.pdf", new byte[]{1}));
        mvc.perform(multipart(ADMIN + "upload").file(new MockMultipartFile("file", "자료.pdf", "application/pdf", new byte[]{1})))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.fileName").value("자료.pdf"));
        mvc.perform(get(ADMIN + ID + "/download")).andExpect(status().isOk()).andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")));
        mvc.perform(delete(ADMIN + ID)).andExpect(status().isOk());
        verify(service).discardPending(ID);
    }

    @Test void publicDownloadsBytesWithAttachmentAndNoCacheHeaders() throws Exception {
        byte[] content = new byte[]{1, 2, 3};
        when(service.download(7L, ID, false)).thenReturn(new ProjectAttachmentService.Download("한글 파일.pdf", content));
        mvc.perform(get("/projects/7/attachments/" + ID + "/download"))
            .andExpect(status().isOk()).andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("filename*=UTF-8''")))
            .andExpect(header().string(HttpHeaders.CACHE_CONTROL,"no-store"))
            .andExpect(header().string("X-Content-Type-Options","nosniff")).andExpect(content().bytes(content));
    }

    @Test void unknownOrPrivateFileReturns404() throws Exception {
        when(service.download(8L, ID, false)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        mvc.perform(get("/projects/8/attachments/" + ID + "/download")).andExpect(status().isNotFound());
    }
}
