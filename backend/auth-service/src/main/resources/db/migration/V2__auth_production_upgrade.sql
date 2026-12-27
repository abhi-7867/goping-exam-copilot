-- Production Auth & RBAC Upgrade Migration (non-destructive, preserves V1 tables and data)

-- 1. Extend users table with mobile number and email verification state
ALTER TABLE auth_schema.users
    ADD COLUMN IF NOT EXISTS mobile_number VARCHAR(20),
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
    ON auth_schema.users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_mobile_number
    ON auth_schema.users (mobile_number)
    WHERE mobile_number IS NOT NULL;

-- Expand allowed role check to also support canonical USER role alongside GoPing roles
ALTER TABLE auth_schema.users
    DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE auth_schema.users
    ADD CONSTRAINT users_role_check
    CHECK (role IN ('USER', 'STUDENT', 'CYBER_CAFE_OP', 'ADMIN'));

-- 2. Track Remember Me flag on refresh_tokens
ALTER TABLE auth_schema.refresh_tokens
    ADD COLUMN IF NOT EXISTS remember_me BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Normalized RBAC tables: roles & user_roles
CREATE TABLE IF NOT EXISTS auth_schema.roles (
    id          UUID PRIMARY KEY,
    name        VARCHAR(32)  NOT NULL UNIQUE,
    description VARCHAR(160),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO auth_schema.roles (id, name, description)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'USER', 'Standard authenticated user'),
    ('00000000-0000-0000-0000-000000000002', 'STUDENT', 'Student candidate account'),
    ('00000000-0000-0000-0000-000000000003', 'CYBER_CAFE_OP', 'Cyber-cafe batch operator'),
    ('00000000-0000-0000-0000-000000000004', 'ADMIN', 'System administrator')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS auth_schema.user_roles (
    user_id     UUID        NOT NULL REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    role_id     UUID        NOT NULL REFERENCES auth_schema.roles(id) ON DELETE RESTRICT,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON auth_schema.user_roles(role_id);

-- Backfill existing users into user_roles idempotently
INSERT INTO auth_schema.user_roles (user_id, role_id)
SELECT u.id, r.id
FROM auth_schema.users u
JOIN auth_schema.roles r ON r.name = u.role
ON CONFLICT DO NOTHING;

-- 4. Single-use, short-lived password reset tokens (SHA-256 hashed only, NEVER plaintext)
CREATE TABLE IF NOT EXISTS auth_schema.password_reset_tokens (
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pwd_reset_user_id ON auth_schema.password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_pwd_reset_active
    ON auth_schema.password_reset_tokens(user_id, expires_at)
    WHERE used_at IS NULL;

-- 5. Single-use email verification tokens (SHA-256 hashed only)
CREATE TABLE IF NOT EXISTS auth_schema.email_verification_tokens (
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verify_user_id ON auth_schema.email_verification_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_email_verify_active
    ON auth_schema.email_verification_tokens(user_id, expires_at)
    WHERE used_at IS NULL;
