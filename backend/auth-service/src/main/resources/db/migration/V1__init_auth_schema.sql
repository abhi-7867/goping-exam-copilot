CREATE SCHEMA IF NOT EXISTS auth_schema;

CREATE TABLE IF NOT EXISTS auth_schema.users (
    id            UUID PRIMARY KEY,
    email         VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    role          VARCHAR(32)  NOT NULL CHECK (role IN ('STUDENT', 'CYBER_CAFE_OP', 'ADMIN')),
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_schema.user_profiles (
    user_id        UUID PRIMARY KEY REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    dob            DATE,
    category       VARCHAR(16)  NOT NULL DEFAULT 'GEN' CHECK (category IN ('GEN', 'OBC', 'SC', 'ST', 'EWS')),
    highest_degree VARCHAR(64)  NOT NULL DEFAULT 'GRADUATE_ANY',
    domicile_state VARCHAR(64)  NOT NULL DEFAULT 'Uttar Pradesh',
    channels       VARCHAR(128) NOT NULL DEFAULT 'WEB_PUSH',
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_schema.refresh_tokens (
    id            UUID PRIMARY KEY,
    user_id       UUID         NOT NULL REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    token_hash    VARCHAR(64)  NOT NULL UNIQUE,
    family_id     UUID         NOT NULL,
    expires_at    TIMESTAMPTZ  NOT NULL,
    revoked_at    TIMESTAMPTZ,
    replaced_by   UUID,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON auth_schema.refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON auth_schema.refresh_tokens(family_id);
