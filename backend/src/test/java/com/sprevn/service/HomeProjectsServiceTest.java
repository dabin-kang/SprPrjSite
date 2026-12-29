package com.sprevn.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeProjects;
import com.sprevn.entity.Project;
import com.sprevn.mapper.HomeProjectsMapper;
import com.sprevn.mapper.ProjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.web.server.ResponseStatusException;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HomeProjectsServiceTest {
    private final HomeProjectsMapper settings = mock(HomeProjectsMapper.class);
    private final ProjectMapper projects = mock(ProjectMapper.class);
    private final ObjectMapper json = new ObjectMapper();
    private final HomeProjectsService service = new HomeProjectsService(settings, projects, json);

    private Project row(long id, String slug, int status) {
        return Project.builder().projectId(id).slug(slug).title("Project "+id).status(status).build();
    }
    private BadSqlGrammarException missing() {
        return new BadSqlGrammarException("settings", "SELECT", new SQLException("missing table", "42S02", 1146));
    }

    @Test void missingTableAndNoSettingsPreserveOldHomepageOrder() {
        when(projects.findActive(0,3)).thenReturn(List.of(row(5,"ydimage",1),row(6,null,1),row(7,"other",1)));
        assertEquals(List.of("changwon-biennale","bulmosan-goods","5"),service.publicView().projectKeys());
        assertEquals(1,service.publicView().projects().size());
        when(settings.find()).thenThrow(missing());
        assertTrue(service.get().automatic());
        verify(settings,never()).createTableIfMissing();
    }

    @Test void automaticDoesNotDuplicateStaticProjectWithCmsSlug() {
        when(projects.findActive(0,3)).thenReturn(List.of(row(5,"changwon-biennale",1),row(6,"new",1),row(7,null,1)));
        assertEquals(List.of("bulmosan-goods","5","6"),service.publicView().projectKeys());
    }

    @Test void savesManualOrderAndFiltersFormerlyPublishedProjects() throws Exception {
        AtomicReference<String> stored = new AtomicReference<>();
        when(settings.find()).thenAnswer(call -> stored.get());
        when(settings.save(anyString())).thenAnswer(call -> { stored.set(call.getArgument(0)); return 1; });
        when(projects.findByProjectId(5L)).thenReturn(Optional.of(row(5,"ydimage",1)));
        when(projects.findByProjectId(6L)).thenReturn(Optional.of(row(6,null,1)));
        HomeProjects request = new HomeProjects(false,List.of("6","lantern-project","5"));
        assertEquals(request,service.save(request));
        assertEquals(request,service.get());
        assertEquals(request.projectKeys(),service.publicView().projectKeys());
        assertEquals(List.of(6L,5L),service.publicView().projects().stream().map(Project::getProjectId).toList());
        when(projects.findByProjectId(6L)).thenReturn(Optional.of(row(6,null,2)));
        when(projects.findByProjectId(5L)).thenReturn(Optional.empty());
        assertEquals(List.of("lantern-project"),service.publicView().projectKeys());
        assertTrue(service.publicView().projects().isEmpty());
        verify(projects,never()).findActive(anyInt(),anyInt());
    }

    @Test void emptyManualSelectionRemainsEmpty() throws Exception {
        when(settings.find()).thenReturn(json.writeValueAsString(new HomeProjects(false,List.of())));
        assertTrue(service.publicView().projectKeys().isEmpty());
        verifyNoInteractions(projects);
    }

    @Test void rejectsInvalidDuplicatePrivateAndMissingProjects() {
        when(projects.findByProjectId(5L)).thenReturn(Optional.of(row(5,"ydimage",2)));
        when(projects.findByProjectId(6L)).thenReturn(Optional.empty());
        when(projects.findByProjectId(7L)).thenReturn(Optional.of(row(7,"changwon-biennale",1)));
        for (List<String> keys : List.of(List.of("unknown"),List.of("0"),List.of("9223372036854775808"),
            List.of("5"),List.of("6"),List.of("7","changwon-biennale"),List.of("lantern-project","lantern-project"),
            List.of("5","6","7","lantern-project"))) {
            assertThrows(IllegalArgumentException.class, () -> service.save(new HomeProjects(false,keys)));
        }
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeProjects(false,Arrays.asList((String)null))));
        assertThrows(IllegalArgumentException.class, () -> service.save(new HomeProjects(null,List.of())));
        verify(settings,never()).save(anyString());
    }

    @Test void firstSaveCreatesDedicatedTableThenRetries() {
        when(settings.save(anyString())).thenThrow(missing()).thenReturn(1);
        assertEquals(HomeProjects.defaults(),service.save(HomeProjects.defaults()));
        var order = inOrder(settings);
        order.verify(settings).save(anyString());
        order.verify(settings).createTableIfMissing();
        order.verify(settings).save(anyString());
    }

    @Test void unrelatedDbFailureDoesNotRestoreDefaultsOrProvisionTable() {
        when(settings.find()).thenThrow(new DataAccessResourceFailureException("connection"));
        assertThrows(DataAccessResourceFailureException.class,service::publicView);
        when(settings.save(anyString())).thenThrow(new DataAccessResourceFailureException("connection"));
        assertThrows(DataAccessResourceFailureException.class, () -> service.save(HomeProjects.defaults()));
        verify(settings,never()).createTableIfMissing();
    }

    @Test void missingCreatePermissionReturns503() {
        when(settings.save(anyString())).thenThrow(missing());
        doThrow(new DataAccessResourceFailureException("permission")).when(settings).createTableIfMissing();
        assertEquals(503,assertThrows(ResponseStatusException.class, () -> service.save(HomeProjects.defaults())).getStatusCode().value());
    }
}
