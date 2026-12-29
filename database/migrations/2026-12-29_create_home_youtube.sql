-- Safe additive migration; the application also tries this on first administrator save.
CREATE TABLE IF NOT EXISTS spr_home_youtube (
    settings_id TINYINT NOT NULL PRIMARY KEY,
    settings_json JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
