-- Only needed if automatic table provisioning is unavailable.
CREATE TABLE IF NOT EXISTS spr_home_projects (
    settings_id TINYINT NOT NULL PRIMARY KEY,
    settings_json JSON NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
