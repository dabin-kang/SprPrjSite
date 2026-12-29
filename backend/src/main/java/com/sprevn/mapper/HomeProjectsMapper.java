package com.sprevn.mapper;

import org.apache.ibatis.annotations.*;

@Mapper
public interface HomeProjectsMapper {
    @Select("SELECT settings_json FROM spr_home_projects WHERE settings_id = 1")
    String find();

    @Insert("""
        INSERT INTO spr_home_projects (settings_id, settings_json)
        VALUES (1, #{json})
        ON DUPLICATE KEY UPDATE settings_json = #{json}
        """)
    int save(@Param("json") String json);

    @Update("""
        CREATE TABLE IF NOT EXISTS spr_home_projects (
            settings_id TINYINT NOT NULL PRIMARY KEY,
            settings_json JSON NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    void createTableIfMissing();
}
