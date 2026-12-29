package com.sprevn.mapper;

import com.sprevn.entity.ProjectCoverImage;
import org.apache.ibatis.annotations.*;
import java.util.List;

@Mapper
public interface ProjectCoverImageMapper {
    @Select("SELECT * FROM spr_project_cover_image WHERE project_id = #{projectId} ORDER BY cover_year DESC, cover_month DESC")
    List<ProjectCoverImage> findAll(@Param("projectId") Long projectId);

    @Select("SELECT * FROM spr_project_cover_image WHERE project_id = #{projectId} AND cover_id = #{coverId}")
    ProjectCoverImage find(@Param("projectId") Long projectId, @Param("coverId") String coverId);

    @Select("SELECT * FROM spr_project_cover_image WHERE project_id = #{projectId} AND cover_year = #{year} AND cover_month = #{month}")
    ProjectCoverImage findMonth(@Param("projectId") Long projectId, @Param("year") int year, @Param("month") int month);

    @Insert("""
        INSERT INTO spr_project_cover_image
        (cover_id, project_id, cover_year, cover_month, file_name, size_bytes, thumbnail_bytes, width, height)
        VALUES (#{coverId}, #{projectId}, #{coverYear}, #{coverMonth}, #{fileName}, #{sizeBytes}, #{thumbnailBytes}, #{width}, #{height})
        """)
    int insert(ProjectCoverImage image);

    @Update("""
        UPDATE spr_project_cover_image SET cover_id = #{image.coverId}, file_name = #{image.fileName},
            size_bytes = #{image.sizeBytes}, thumbnail_bytes = #{image.thumbnailBytes},
            width = #{image.width}, height = #{image.height}
        WHERE project_id = #{image.projectId} AND cover_year = #{image.coverYear}
            AND cover_month = #{image.coverMonth} AND cover_id = #{previousId}
        """)
    int replace(@Param("image") ProjectCoverImage image, @Param("previousId") String previousId);

    @Delete("DELETE FROM spr_project_cover_image WHERE project_id = #{projectId} AND cover_id = #{coverId}")
    int delete(@Param("projectId") Long projectId, @Param("coverId") String coverId);

    @Update("""
        CREATE TABLE IF NOT EXISTS spr_project_cover_image (
            cover_id CHAR(36) NOT NULL PRIMARY KEY,
            project_id BIGINT NOT NULL,
            cover_year SMALLINT NOT NULL,
            cover_month TINYINT NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            size_bytes BIGINT NOT NULL,
            thumbnail_bytes BIGINT NOT NULL,
            width INT NOT NULL,
            height INT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uk_project_cover_month (project_id, cover_year, cover_month),
            CONSTRAINT fk_project_cover_image FOREIGN KEY (project_id)
                REFERENCES spr_project(project_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    void createTableIfMissing();
}
