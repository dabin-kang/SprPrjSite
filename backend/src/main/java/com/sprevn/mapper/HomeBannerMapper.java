package com.sprevn.mapper;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface HomeBannerMapper {
    @Select("SELECT banner_json FROM spr_home_banner WHERE banner_id = 1")
    String find();

    @Insert("""
        INSERT INTO spr_home_banner (banner_id, banner_json)
        VALUES (1, #{json})
        ON DUPLICATE KEY UPDATE banner_json = #{json}
        """)
    int save(@Param("json") String json);

    // Only invoked on an authenticated administrator's first save when the
    // dedicated table does not exist. No existing table is altered.
    @Update("""
        CREATE TABLE IF NOT EXISTS spr_home_banner (
            banner_id TINYINT NOT NULL PRIMARY KEY,
            banner_json JSON NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    void createTableIfMissing();
}
