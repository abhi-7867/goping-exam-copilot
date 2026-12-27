CREATE SCHEMA IF NOT EXISTS exam_schema;

CREATE TABLE IF NOT EXISTS exam_schema.exams (
    id                 VARCHAR(64)  PRIMARY KEY,
    slug               VARCHAR(128) NOT NULL UNIQUE,
    portal_id          VARCHAR(64)  NOT NULL,
    portal_name        VARCHAR(128),
    organization       VARCHAR(180),
    category           VARCHAR(32)  NOT NULL DEFAULT 'CENTRAL',
    advt_no            VARCHAR(80),
    title              VARCHAR(220) NOT NULL,
    summary            TEXT,
    vacancies          INTEGER,
    eligibility_cfg    JSONB        NOT NULL,
    correction_open    BOOLEAN      NOT NULL DEFAULT FALSE,
    correction_ends_at TIMESTAMPTZ,
    deadline_at        TIMESTAMPTZ  NOT NULL,
    official_url       VARCHAR(255),
    version            BIGINT       NOT NULL DEFAULT 0,
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exams_portal_id ON exam_schema.exams (portal_id);
CREATE INDEX IF NOT EXISTS idx_exams_deadline ON exam_schema.exams (deadline_at ASC);

CREATE TABLE IF NOT EXISTS exam_schema.document_specs (
    id             BIGSERIAL    PRIMARY KEY,
    exam_id        VARCHAR(64)  NOT NULL REFERENCES exam_schema.exams(id) ON DELETE CASCADE,
    doc_type       VARCHAR(32)  NOT NULL,
    label          VARCHAR(120) NOT NULL,
    formats        VARCHAR(64)  NOT NULL DEFAULT 'JPG,JPEG',
    target_width   INTEGER      NOT NULL,
    target_height  INTEGER      NOT NULL,
    min_kb         INTEGER      NOT NULL,
    max_kb         INTEGER      NOT NULL,
    dpi            INTEGER      NOT NULL DEFAULT 200,
    dimensions_txt VARCHAR(120) NOT NULL,
    rules_json     JSONB        NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (exam_id, doc_type)
);

CREATE TABLE IF NOT EXISTS exam_schema.exam_subscriptions (
    id            BIGSERIAL   PRIMARY KEY,
    exam_id       VARCHAR(64) NOT NULL REFERENCES exam_schema.exams(id) ON DELETE CASCADE,
    portal_id     VARCHAR(64) NOT NULL,
    user_id       VARCHAR(64) NOT NULL,
    channel       VARCHAR(24) NOT NULL CHECK (channel IN ('WEB_PUSH', 'EMAIL', 'TELEGRAM')),
    subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (exam_id, user_id, channel)
);

-- Composite index supporting zero-offset keyset pagination: WHERE portal_id = :portalId AND id > :lastId ORDER BY id LIMIT 500
CREATE INDEX IF NOT EXISTS idx_exam_subs_portal_keyset
    ON exam_schema.exam_subscriptions (portal_id, id ASC);

CREATE INDEX IF NOT EXISTS idx_exam_subs_user
    ON exam_schema.exam_subscriptions (user_id);

-- Seed sample exams matching frontend mocks
INSERT INTO exam_schema.exams (id, slug, portal_id, portal_name, organization, category, advt_no, title, vacancies, eligibility_cfg, correction_open, correction_ends_at, deadline_at, official_url)
VALUES
    ('exam-ssc-cgl-2026', 'ssc-cgl-2026', 'ssc-nic', 'SSC OTR Portal', 'Staff Selection Commission (SSC)', 'CENTRAL', 'HQ-PPII03(2)/2026', 'SSC Combined Graduate Level (CGL) 2026', 14582,
     '{"minAge":18,"maxAge":32,"ageCutoffDate":"2026-08-01","relaxation":{"GEN":0,"EWS":0,"OBC":3,"SC":5,"ST":5},"degrees":["GRADUATE_ANY","BTECH","BSC_MATH_STATS","POST_GRADUATE"],"domicile":"All India"}'::jsonb,
     TRUE, '2026-12-25T23:00:00+05:30', '2026-12-24T23:00:00+05:30', 'https://ssc.gov.in'),
    ('exam-rrb-ntpc-2026', 'rrb-ntpc-2026', 'rrb-apply', 'RRB Apply Portal', 'Railway Recruitment Boards', 'RAILWAY', 'CEN 05/2026', 'RRB NTPC Graduate Posts Recruitment 2026', 8113,
     '{"minAge":18,"maxAge":36,"ageCutoffDate":"2027-01-01","relaxation":{"GEN":0,"EWS":0,"OBC":3,"SC":5,"ST":5},"degrees":["GRADUATE_ANY","BTECH","BSC_MATH_STATS","POST_GRADUATE"],"domicile":"All India"}'::jsonb,
     FALSE, NULL, '2027-01-05T23:59:00+05:30', 'https://www.rrbapply.gov.in'),
    ('exam-uppsc-pcs-2026', 'uppsc-pcs-2026', 'uppsc-up', 'UPPSC Prayagraj', 'Uttar Pradesh Public Service Commission', 'STATE_PSC', 'A-1/E-1/2026', 'UPPSC Combined State / Upper Subordinate (PCS) 2026', 486,
     '{"minAge":21,"maxAge":40,"ageCutoffDate":"2026-07-01","relaxation":{"GEN":0,"EWS":0,"OBC":5,"SC":5,"ST":5},"degrees":["GRADUATE_ANY","BTECH","BSC_MATH_STATS","POST_GRADUATE"],"domicile":"Uttar Pradesh domicile required for reservation"}'::jsonb,
     FALSE, NULL, '2026-12-23T23:59:00+05:30', 'https://uppsc.up.nic.in')
ON CONFLICT (id) DO NOTHING;

INSERT INTO exam_schema.document_specs (exam_id, doc_type, label, formats, target_width, target_height, min_kb, max_kb, dpi, dimensions_txt, rules_json)
VALUES
    ('exam-ssc-cgl-2026', 'PHOTO', 'Passport Photograph', 'JPG,JPEG', 200, 230, 20, 50, 200, '3.5 cm x 4.5 cm (200 x 230 px)', '["Plain light background","No cap or spectacles"]'::jsonb),
    ('exam-ssc-cgl-2026', 'SIGNATURE', 'Candidate Signature', 'JPG,JPEG', 280, 120, 10, 20, 200, '4.0 cm x 2.0 cm (280 x 120 px)', '["Black/blue ink on white paper","No ALL CAPS"]'::jsonb),
    ('exam-rrb-ntpc-2026', 'PHOTO', 'Passport Photograph', 'JPG,JPEG', 320, 410, 30, 70, 100, '35 mm x 45 mm', '["Plain white background","Recent photo"]'::jsonb)
ON CONFLICT (exam_id, doc_type) DO NOTHING;
