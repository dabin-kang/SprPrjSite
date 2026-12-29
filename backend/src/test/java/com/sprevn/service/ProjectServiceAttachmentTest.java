package com.sprevn.service;

import com.sprevn.entity.Project;
import com.sprevn.entity.ProjectAttachment;
import com.sprevn.mapper.ProjectContentMapper;
import com.sprevn.mapper.ProjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.any;

class ProjectServiceAttachmentTest {
    private final ProjectMapper projects = mock(ProjectMapper.class);
    private final ProjectContentMapper content = mock(ProjectContentMapper.class);
    private final ProjectAttachmentService attachments = mock(ProjectAttachmentService.class);
    private final ProjectService service = new ProjectService(projects, content, attachments);
    private final String fileId = "a1111111-1111-1111-1111-111111111111";

    @Test void createsProjectBeforeClaimingUploadedFiles() {
        Project project = Project.builder().title("새 프로젝트").slug("new-project").projectNo(7)
                .status(1).attachmentIds(List.of(fileId)).build();
        when(projects.insert(any())).thenAnswer(call -> {
            Project inserted = call.getArgument(0);
            inserted.setProjectId(42L);
            return 1;
        });
        service.createProject(project);
        var order = inOrder(projects, attachments);
        order.verify(projects).insert(project);
        order.verify(attachments).replaceForProject(42L, List.of(fileId));
    }

    @Test void returnsAttachmentMetadataInDetailAndUpdatesReferencesAfterProjectSave() {
        Project existing = existingProject();
        ProjectAttachment file = new ProjectAttachment(fileId, 42L, "자료.pdf", 100, 0);
        when(attachments.forProject(42L)).thenReturn(List.of(file));
        assertEquals(List.of(file), service.getProject(42L).getAttachments());
        when(projects.update(any())).thenReturn(1);
        service.updateProject(Project.builder().projectId(42L).attachmentIds(List.of()).build());
        var order = inOrder(projects, attachments);
        order.verify(projects).update(existing);
        order.verify(attachments).replaceForProject(42L, List.of());
    }

    @Test void deletionPassesOnlyDeletedProjectFilesForAfterCommitCleanup() {
        existingProject();
        ProjectAttachment file = new ProjectAttachment(fileId, 42L, "자료.pdf", 100, 0);
        when(attachments.forProject(42L)).thenReturn(List.of(file));
        when(projects.delete(42L)).thenReturn(1);
        service.deleteProject(42L);
        var order = inOrder(projects, attachments);
        order.verify(projects).delete(42L);
        order.verify(attachments).deleteStorageAfterCommit(List.of(file));
    }

    private Project existingProject() {
        Project project = Project.builder().projectId(42L).title("기존").slug("existing")
                .projectNo(7).status(0).sortOrder(0).build();
        when(projects.findByProjectId(42L)).thenReturn(Optional.of(project));
        when(content.findSections(42L)).thenReturn(List.of());
        when(content.findImages(42L)).thenReturn(List.of());
        return project;
    }
}
