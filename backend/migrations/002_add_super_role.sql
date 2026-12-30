-- 002_add_super_role.sql
-- Add 'super' role as highest privilege above 'admin' and 'user'

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('super', 'admin', 'user'));
