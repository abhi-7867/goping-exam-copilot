CREATE SCHEMA IF NOT EXISTS poller_schema;

CREATE TABLE IF NOT EXISTS poller_schema.portal_targets (
    portal_id          VARCHAR(64)  PRIMARY KEY,
    portal_name        VARCHAR(160) NOT NULL,
    target_url         VARCHAR(255) NOT NULL,
    category           VARCHAR(32)  NOT NULL,
    linked_exam_ids    TEXT         NOT NULL DEFAULT '',
    monitoring_enabled BOOLEAN      NOT NULL DEFAULT TRUE,
    current_status     VARCHAR(16)  NOT NULL DEFAULT 'UP'
        CHECK (current_status IN ('UP', 'DEGRADED', 'DOWN', 'RECOVERED')),
    last_latency_ms    INTEGER      NOT NULL DEFAULT 0,
    ssl_days_left      INTEGER      NOT NULL DEFAULT 90,
    last_checked_at    TIMESTAMPTZ,
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS poller_schema.portal_health_logs (
    id           BIGSERIAL    PRIMARY KEY,
    portal_id    VARCHAR(64)  NOT NULL REFERENCES poller_schema.portal_targets(portal_id) ON DELETE CASCADE,
    reachable    BOOLEAN      NOT NULL,
    http_status  INTEGER,
    latency_ms   INTEGER      NOT NULL,
    ssl_days_left INTEGER     NOT NULL DEFAULT -1,
    error_code   VARCHAR(64),
    checked_at   TIMESTAMPTZ  NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_portal_health_logs_portal_checked
    ON poller_schema.portal_health_logs (portal_id, checked_at DESC);

CREATE TABLE IF NOT EXISTS poller_schema.outbox_events (
    id             BIGSERIAL    PRIMARY KEY,
    event_id       VARCHAR(64)  NOT NULL UNIQUE,
    topic          VARCHAR(128) NOT NULL,
    partition_key  VARCHAR(128) NOT NULL,
    event_type     VARCHAR(64)  NOT NULL,
    schema_version INTEGER      NOT NULL DEFAULT 1,
    payload_json   TEXT         NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    published_at   TIMESTAMPTZ
);

-- Partial index keeps outbox relay scans fast and tiny regardless of total historical rows.
CREATE INDEX IF NOT EXISTS idx_outbox_events_unpublished
    ON poller_schema.outbox_events (id ASC)
    WHERE published_at IS NULL;

-- Seed default Indian government exam portals
INSERT INTO poller_schema.portal_targets (portal_id, portal_name, target_url, category, linked_exam_ids)
VALUES
    ('ssc-nic', 'SSC One-Time Registration (ssc.gov.in)', 'https://ssc.gov.in', 'CENTRAL', 'exam-ssc-cgl-2026,exam-ssc-chsl-2026'),
    ('rrb-apply', 'Railway Recruitment Board (rrbapply.gov.in)', 'https://www.rrbapply.gov.in', 'RAILWAY', 'exam-rrb-ntpc-2026,exam-rrb-je-2026'),
    ('uppsc-up', 'UPPSC Prayagraj Portal (uppsc.up.nic.in)', 'https://uppsc.up.nic.in', 'STATE_PSC', 'exam-uppsc-pcs-2026'),
    ('ibps-online', 'IBPS Recruitment Portal (ibps.in)', 'https://www.ibps.in', 'BANKING', 'exam-ibps-po-2026'),
    ('upsc-online', 'UPSC Online Application (upsconline.nic.in)', 'https://upsconline.nic.in', 'CENTRAL', 'exam-upsc-cse-2027'),
    ('nta-exams', 'NTA Examination Services (exams.nta.ac.in)', 'https://exams.nta.ac.in', 'ENTRANCE', 'exam-nta-ugc-net-2026')
ON CONFLICT (portal_id) DO NOTHING;
