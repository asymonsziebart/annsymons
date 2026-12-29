import { getSql } from "@/lib/db";

/**
 * Create / upgrade site_users so owner login works without a manual Neon paste.
 * Safe to call on every login (IF NOT EXISTS).
 */
export async function ensureSiteUsersSchema(): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS site_users (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        status TEXT NOT NULL DEFAULT 'pending',
        allowed_pages TEXT NOT NULL DEFAULT '[]',
        admin_note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        decided_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Older installs may predate the role column.
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'member'
    `;

    // Required TOTP MFA columns (idempotent).
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT false
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_secret_enc TEXT
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_backup_hashes TEXT NOT NULL DEFAULT '[]'
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_enrolled_at TIMESTAMPTZ
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_last_step BIGINT
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_failed_attempts INT NOT NULL DEFAULT 0
    `;
    await sql`
      ALTER TABLE site_users
      ADD COLUMN IF NOT EXISTS mfa_locked_until TIMESTAMPTZ
    `;

    await sql`
      CREATE UNIQUE INDEX IF NOT EXISTS site_users_email_lower_uidx
      ON site_users (lower(email))
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS site_users_status_created_idx
      ON site_users (status, created_at DESC)
    `;

    // Allow family "games" role (password-only Time Travel accounts).
    await sql`ALTER TABLE site_users DROP CONSTRAINT IF EXISTS site_users_role_check`;
    await sql`
      ALTER TABLE site_users
      ADD CONSTRAINT site_users_role_check
      CHECK (role IN ('owner', 'member', 'games'))
    `;

    return true;
  } catch {
    return false;
  }
}
