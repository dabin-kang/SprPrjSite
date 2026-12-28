-- Run against the existing Railway MySQL database before deploying the role-aware backend.
-- Existing rows receive MEMBER as the column default. Existing editor assignments are preserved.
ALTER TABLE spr_sign
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'MEMBER'
    COMMENT 'Account role: ADMIN, EDITOR, MEMBER'
    AFTER status;

UPDATE spr_sign
SET role = 'MEMBER'
WHERE role IS NULL OR role = '';

UPDATE spr_sign
SET role = 'ADMIN'
WHERE LOWER(id) = 'admin';
