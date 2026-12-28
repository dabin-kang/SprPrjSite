package com.sprevn.mapper;

import com.sprevn.entity.Magazine;
import org.apache.ibatis.annotations.*;

import java.util.List;
import java.util.Optional;

@Mapper
public interface MagazineMapper {

    @Select("SELECT * FROM spr_magazine ORDER BY created_at DESC LIMIT #{size} OFFSET #{offset}")
    List<Magazine> findAll(@Param("offset") int offset, @Param("size") int size);

    @Select("SELECT COUNT(*) FROM spr_magazine")
    int countAll();

    @Select("SELECT * FROM spr_magazine WHERE created_by = #{createdBy} ORDER BY created_at DESC LIMIT #{size} OFFSET #{offset}")
    List<Magazine> findByCreator(@Param("createdBy") Long createdBy, @Param("offset") int offset, @Param("size") int size);

    @Select("SELECT COUNT(*) FROM spr_magazine WHERE created_by = #{createdBy}")
    int countByCreator(@Param("createdBy") Long createdBy);

    @Select("SELECT * FROM spr_magazine WHERE magazine_id = #{magazineId} AND created_by = #{createdBy}")
    Optional<Magazine> findByMagazineIdAndCreator(@Param("magazineId") Long magazineId, @Param("createdBy") Long createdBy);

    @Select("""
        <script>
        SELECT COUNT(*) FROM spr_magazine
        WHERE status = 1
        <if test="category != null and category != ''">AND category = #{category}</if>
        <if test="year != null">AND YEAR(COALESCE(magazine_date, created_at)) = #{year}</if>
        <if test="month != null">AND MONTH(COALESCE(magazine_date, created_at)) = #{month}</if>
        </script>
        """)
    int countPublishedFiltered(
            @Param("category") String category,
            @Param("year") Integer year,
            @Param("month") Integer month);

    @Select("SELECT DISTINCT YEAR(COALESCE(magazine_date, created_at)) FROM spr_magazine WHERE status = 1 ORDER BY 1 DESC")
    List<Integer> findPublishedYears();

    @Select("SELECT * FROM spr_magazine WHERE magazine_id = #{magazineId}")
    Optional<Magazine> findByMagazineId(Long magazineId);

    @Select("""
        <script>
        SELECT * FROM spr_magazine
        WHERE status = 1
        <if test="category != null and category != ''">AND category = #{category}</if>
        <if test="year != null">AND YEAR(COALESCE(magazine_date, created_at)) = #{year}</if>
        <if test="month != null">AND MONTH(COALESCE(magazine_date, created_at)) = #{month}</if>
        ORDER BY COALESCE(magazine_date, DATE(created_at)) DESC, magazine_id DESC
        LIMIT #{size} OFFSET #{offset}
        </script>
        """)
    List<Magazine> findPublishedFiltered(
            @Param("category") String category,
            @Param("year") Integer year,
            @Param("month") Integer month,
            @Param("offset") int offset,
            @Param("size") int size);

    @Insert("""
        INSERT INTO spr_magazine (title, content, category, thumbnail, magazine_date, view_count, status, created_by, created_at)
        VALUES (#{title}, #{content}, #{category}, #{thumbnail}, #{magazineDate}, 0, #{status}, #{createdBy}, NOW())
    """)
    @Options(useGeneratedKeys = true, keyProperty = "magazineId")
    int insert(Magazine magazine);

    @Update("""
        UPDATE spr_magazine
        SET title = #{title}, content = #{content}, category = #{category},
            thumbnail = #{thumbnail}, magazine_date = #{magazineDate}, status = #{status}
        WHERE magazine_id = #{magazineId}
    """)
    int update(Magazine magazine);

    @Update("""
        UPDATE spr_magazine
        SET title = #{title}, content = #{content}, category = #{category},
            thumbnail = #{thumbnail}, magazine_date = #{magazineDate}, status = #{status}
        WHERE magazine_id = #{magazineId} AND created_by = #{createdBy}
    """)
    int updateOwned(Magazine magazine);

    @Update("UPDATE spr_magazine SET view_count = view_count + 1 WHERE magazine_id = #{magazineId}")
    int increaseViewCount(Long magazineId);

    @Delete("DELETE FROM spr_magazine WHERE magazine_id = #{magazineId}")
    int delete(Long magazineId);

    @Delete("DELETE FROM spr_magazine WHERE magazine_id = #{magazineId} AND created_by = #{createdBy}")
    int deleteOwned(@Param("magazineId") Long magazineId, @Param("createdBy") Long createdBy);
}
