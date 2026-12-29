-- Run on the existing Railway MySQL database only if automatic provisioning is unavailable.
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
