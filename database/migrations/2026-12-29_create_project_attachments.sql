-- Additive migration. The upload endpoint also creates the table on first use.
CREATE TABLE IF NOT EXISTS spr_project_attachment (
    file_id CHAR(36) NOT NULL PRIMARY KEY,
    project_id BIGINT NULL,
    file_name VARCHAR(255) NOT NULL,
    size_bytes BIGINT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_attachment_project_order (project_id, sort_order),
    CONSTRAINT fk_attachment_project FOREIGN KEY (project_id)
        REFERENCES spr_project(project_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
