-- Execute this migration once on the existing Railway MySQL database.
-- Existing members become MEMBER through the column default.
-- The legacy admin login is explicitly marked ADMIN and remains protected.
ALTER TABLE spr_sign
    ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'MEMBER'
    COMMENT 'Account role: ADMIN, EDITOR, MEMBER'
    AFTER status;

UPDATE spr_sign
SET role = CASE
    WHEN LOWER(id) = 'admin' THEN 'ADMIN'
    ELSE 'MEMBER'
END;

-- Existing magazine rows keep their current created_by values.
-- No member or magazine records are deleted or rewritten.
