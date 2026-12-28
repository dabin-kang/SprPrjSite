-- Run once on Railway MySQL after taking a database backup.
-- Existing articles keep their original registration date as the initial publication date.
ALTER TABLE spr_magazine
    ADD COLUMN magazine_date DATE NULL
    COMMENT 'Editorial publication date'
    AFTER thumbnail;

UPDATE spr_magazine
SET magazine_date = DATE(created_at)
WHERE magazine_date IS NULL;
