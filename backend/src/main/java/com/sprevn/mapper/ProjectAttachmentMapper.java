package com.sprevn.mapper;

import com.sprevn.entity.ProjectAttachment;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface ProjectAttachmentMapper {
    @Select("""
        SELECT file_id, project_id, file_name, size_bytes, sort_order
        FROM spr_project_attachment WHERE project_id = #{projectId}
        ORDER BY sort_order, file_id
        """)
    List<ProjectAttachment> findForProject(@Param("projectId") Long projectId);

    @Select("""
        SELECT file_id, project_id, file_name, size_bytes, sort_order
        FROM spr_project_attachment WHERE file_id = #{fileId}
        """)
    ProjectAttachment find(@Param("fileId") String fileId);

    @Select("""
        SELECT file_id, project_id, file_name, size_bytes, sort_order
        FROM spr_project_attachment WHERE file_id = #{fileId} FOR UPDATE
        """)
    ProjectAttachment lock(@Param("fileId") String fileId);

    @Select("""
        SELECT a.file_id, a.project_id, a.file_name, a.size_bytes, a.sort_order
        FROM spr_project_attachment a JOIN spr_project p ON a.project_id = p.project_id
        WHERE a.file_id = #{fileId} AND a.project_id = #{projectId} AND p.status = 1
        """)
    ProjectAttachment findPublished(@Param("projectId") Long projectId, @Param("fileId") String fileId);

    @Insert("""
        INSERT INTO spr_project_attachment(file_id, file_name, size_bytes)
        VALUES (#{fileId}, #{fileName}, #{sizeBytes})
        """)
    int insertPending(ProjectAttachment attachment);

    @Update("""
        UPDATE spr_project_attachment SET project_id = #{projectId}, sort_order = #{sortOrder}
        WHERE file_id = #{fileId} AND (project_id IS NULL OR project_id = #{projectId})
        """)
    int attach(@Param("fileId") String fileId, @Param("projectId") Long projectId, @Param("sortOrder") int sortOrder);

    @Delete("DELETE FROM spr_project_attachment WHERE file_id = #{fileId} AND project_id IS NULL")
    int deletePending(@Param("fileId") String fileId);

    @Delete("DELETE FROM spr_project_attachment WHERE file_id = #{fileId} AND project_id = #{projectId}")
    int deleteAttached(@Param("fileId") String fileId, @Param("projectId") Long projectId);

    @Update("""
        CREATE TABLE IF NOT EXISTS spr_project_attachment (
            file_id CHAR(36) NOT NULL PRIMARY KEY,
            project_id BIGINT NULL,
            file_name VARCHAR(255) NOT NULL,
            size_bytes BIGINT NOT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_attachment_project_order (project_id, sort_order),
            CONSTRAINT fk_attachment_project FOREIGN KEY (project_id)
                REFERENCES spr_project(project_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    void createTableIfMissing();
}
