-- Execute in MySQL Workbench while connected as a database administrator.
-- Replace CHANGE_ME with a new unique password. Never commit your real password.
-- Use a new empty database when evaluating this implementation.
CREATE DATABASE IF NOT EXISTS rajabojun_pastry_mng_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'pastry_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON rajabojun_pastry_mng_db.* TO 'pastry_app'@'localhost';
-- These schema-level grants are for a local development migration account.
-- In production use a separate migration account and a least-privilege runtime user.
