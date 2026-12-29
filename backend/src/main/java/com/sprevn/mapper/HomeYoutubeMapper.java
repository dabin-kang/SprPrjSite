package com.sprevn.mapper;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface HomeYoutubeMapper {
    @Select("SELECT settings_json FROM spr_home_youtube WHERE settings_id = 1")
    String find();

    @Insert("""
        INSERT INTO spr_home_youtube (settings_id, settings_json)
        VALUES (1, #{json})
        ON DUPLICATE KEY UPDATE settings_json = #{json}
        """)
    int save(@Param("json") String json);

    @Update("""
        CREATE TABLE IF NOT EXISTS spr_home_youtube (
            settings_id TINYINT NOT NULL PRIMARY KEY,
            settings_json JSON NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    void createTableIfMissing();
}
