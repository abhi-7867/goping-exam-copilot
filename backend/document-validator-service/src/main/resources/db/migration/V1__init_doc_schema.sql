CREATE SCHEMA IF NOT EXISTS doc_schema;

CREATE TABLE IF NOT EXISTS doc_schema.doc_jobs (
    job_id            VARCHAR(64)  PRIMARY KEY,
    batch_group_id    VARCHAR(64),
    user_id           VARCHAR(64)  NOT NULL,
    candidate_label   VARCHAR(120),
    exam_slug         VARCHAR(128) NOT NULL,
    doc_type          VARCHAR(32)  NOT NULL,
    status            VARCHAR(24)  NOT NULL CHECK (status IN ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED')),
    original_filename VARCHAR(255) NOT NULL,
    detected_mime     VARCHAR(64),
    before_kb         INTEGER      NOT NULL DEFAULT 0,
    before_width      INTEGER      NOT NULL DEFAULT 0,
    before_height     INTEGER      NOT NULL DEFAULT 0,
    after_kb          INTEGER,
    after_width       INTEGER,
    after_height      INTEGER,
    after_dpi         INTEGER,
    object_key        VARCHAR(255),
    download_url      TEXT,
    download_expires  TIMESTAMPTZ,
    failure_reason    TEXT,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    completed_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_doc_jobs_user ON doc_schema.doc_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_doc_jobs_batch ON doc_schema.doc_jobs (batch_group_id) WHERE batch_group_id IS NOT NULL;
