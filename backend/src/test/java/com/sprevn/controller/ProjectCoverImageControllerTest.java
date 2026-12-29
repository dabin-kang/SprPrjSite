package com.sprevn.controller;

import com.sprevn.config.SecurityConfig;
import com.sprevn.entity.ProjectCoverImage;
import com.sprevn.security.CustomUserDetailsService;
import com.sprevn.service.ProjectCoverImageService;
import com.sprevn.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.util.List;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ProjectCoverImageController.class)
@Import(SecurityConfig.class)
class ProjectCoverImageControllerTest {
    private static final String ID = "a1111111-1111-1111-1111-111111111111";
    private static final String PUB = "/projects/5/cover-images";
    private static final String ADMIN = "/projects/admin/5/cover-images";
    @Autowired MockMvc mvc;
    @MockitoBean ProjectCoverImageService service;
    @MockitoBean JwtUtil jwtUtil;
    @MockitoBean CustomUserDetailsService users;

    @Test void anonymousCannotManage() throws Exception {
        mvc.perform(get("/projects/admin/cover-images/project")).andExpect(status().isForbidden());
        mvc.perform(get(ADMIN)).andExpect(status().isForbidden());
        mvc.perform(multipart(ADMIN).file("file", new byte[]{1}).param("year","2027").param("month","1")).andExpect(status().isForbidden());
        mvc.perform(delete(ADMIN+"/"+ID)).andExpect(status().isForbidden());
        mvc.perform(get(ADMIN+"/"+ID+"/thumbnail")).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles="EDITOR") void editorCannotManage() throws Exception {
        mvc.perform(multipart(ADMIN).file("file", new byte[]{1}).param("year","2027").param("month","1")).andExpect(status().isForbidden());
        mvc.perform(delete(ADMIN+"/"+ID)).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test @WithMockUser(roles="ADMIN") void adminCanSaveAndDelete() throws Exception {
        when(service.save(eq(5L), eq(2027), eq(1), isNull(), any())).thenReturn(new ProjectCoverImage(ID,5L,2027,1,"test.png",1,1,1,1));
        mvc.perform(multipart(ADMIN).file("file",new byte[]{1}).param("year","2027").param("month","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.coverMonth").value(1));
        mvc.perform(delete(ADMIN+"/"+ID)).andExpect(status().isOk());
        verify(service).delete(5L,ID);
    }

    @Test void publicListThumbnailAndOriginalDownloadHaveCorrectHeaders() throws Exception {
        byte[] bytes = {1,2,3};
        when(service.list(5L,false)).thenReturn(List.of(new ProjectCoverImage(ID,5L,2027,1,"한글.png",3,3,1,1)));
        when(service.download(5L, ID,false,true)).thenReturn(new ProjectCoverImageService.Download("thumbnail.jpg",bytes));
        when(service.download(5L, ID,false,false)).thenReturn(new ProjectCoverImageService.Download("한글.png",bytes));
        mvc.perform(get(PUB)).andExpect(status().isOk()).andExpect(jsonPath("$.data[0].coverYear").value(2027));
        mvc.perform(get(PUB+"/"+ID+"/thumbnail")).andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"))
            .andExpect(content().bytes(bytes));
        mvc.perform(get(PUB+"/"+ID+"/download")).andExpect(status().isOk())
            .andExpect(content().contentType("application/octet-stream")).andExpect(content().bytes(bytes))
            .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,containsString("filename*=UTF-8''")))
            .andExpect(header().string(HttpHeaders.CACHE_CONTROL,"no-store"));
    }
}
