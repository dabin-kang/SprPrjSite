-- Safe additive migration; can be run more than once.
-- Used on the first administrator save if the table is missing.
-- If the application DB account cannot create tables, run manually in Railway MySQL.
CREATE TABLE IF NOT EXISTS spr_home_banner (
    banner_id TINYINT NOT NULL PRIMARY KEY,
    banner_json JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
