-- Logical Database-per-Service schemas on a single PostgreSQL instance
-- Executed automatically on first PostgreSQL container boot.

CREATE SCHEMA IF NOT EXISTS auth_schema;
CREATE SCHEMA IF NOT EXISTS poller_schema;
CREATE SCHEMA IF NOT EXISTS exam_schema;
CREATE SCHEMA IF NOT EXISTS doc_schema;
CREATE SCHEMA IF NOT EXISTS notif_schema;

-- Grant full ownership to application role
GRANT ALL PRIVILEGES ON SCHEMA auth_schema TO CURRENT_USER;
GRANT ALL PRIVILEGES ON SCHEMA poller_schema TO CURRENT_USER;
GRANT ALL PRIVILEGES ON SCHEMA exam_schema TO CURRENT_USER;
GRANT ALL PRIVILEGES ON SCHEMA doc_schema TO CURRENT_USER;
GRANT ALL PRIVILEGES ON SCHEMA notif_schema TO CURRENT_USER;
