CREATE SCHEMA IF NOT EXISTS notif_schema;

CREATE TABLE IF NOT EXISTS notif_schema.notification_logs (
    id             BIGSERIAL    PRIMARY KEY,
    event_id       VARCHAR(64)  NOT NULL,
    alert_id       VARCHAR(64)  NOT NULL,
    user_id        VARCHAR(64)  NOT NULL,
    portal_id      VARCHAR(64),
    exam_id        VARCHAR(64),
    channel        VARCHAR(24)  NOT NULL,
    status         VARCHAR(24)  NOT NULL CHECK (status IN ('SENT', 'SKIPPED_DEDUP', 'SKIPPED_COOLDOWN', 'FAILED')),
    error_message  TEXT,
    dispatched_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_logs_user ON notif_schema.notification_logs (user_id, dispatched_at DESC);

CREATE TABLE IF NOT EXISTS notif_schema.dlq_audit_records (
    id             BIGSERIAL    PRIMARY KEY,
    message_id     VARCHAR(64)  NOT NULL UNIQUE,
    topic          VARCHAR(128) NOT NULL,
    partition_key  VARCHAR(128),
    attempt_count  INTEGER      NOT NULL DEFAULT 1,
    error_reason   TEXT         NOT NULL,
    headers_json   TEXT,
    payload_json   TEXT         NOT NULL,
    failed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    replayed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_dlq_audit_failed_at ON notif_schema.dlq_audit_records (failed_at DESC);
