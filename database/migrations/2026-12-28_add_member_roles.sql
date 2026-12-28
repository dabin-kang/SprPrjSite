-- ONE-TIME migration for the existing Railway MySQL database.
-- Take a Railway backup before running this file.
-- Existing rows receive MEMBER; no account or magazine rows are deleted.
-- This file intentionally uses standard MySQL ALTER TABLE syntax (no ADD COLUMN IF NOT EXISTS).
ALTER TABLE spr_sign
    ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'MEMBER'
    COMMENT 'Account role: ADMIN, EDITOR, MEMBER'
    AFTER status;

-- Preserve existing accounts and mark the legacy admin login as ADMIN.
UPDATE spr_sign
SET role = 'ADMIN'
WHERE LOWER(id) = 'admin';

-- Existing magazines and their created_by values are intentionally unchanged.
