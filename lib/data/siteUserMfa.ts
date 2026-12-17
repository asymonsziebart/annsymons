import { getSql, getSqlOrThrow } from "@/lib/db";
import { ensureSiteUsersSchema } from "@/lib/data/ensureSiteUsersSchema";
import {
  getSiteUserById,
  listSiteUsers,
  type SiteUserAuthRow,
  type SiteUserRow,
} from "@/lib/data/siteUsers";
import {
  consumeBackupCode,
  generateBackupCodes,
  hashBackupCodes,
  parseBackupHashes,
} from "@/lib/mfa/backupCodes";
import { decryptSecret, encryptSecret } from "@/lib/mfa/encryption";
import { verifyTotpCode } from "@/lib/mfa/totp";

const DB_LOCK_AFTER = 8;

export type SiteUserMfaRow = SiteUserAuthRow & {
  mfaEnabled: boolean;
  mfaSecretEnc: string | null;
  mfaBackupHashes: string[];
  mfaEnrolledAt: string | null;
  mfaLastStep: number | null;
  mfaFailedAttempts: number;
  mfaLockedUntil: string | null;
};

function mapMfaFields(row: Record<string, unknown>): Pick<
  SiteUserMfaRow,
  | "mfaEnabled"
  | "mfaSecretEnc"
  | "mfaBackupHashes"
  | "mfaEnrolledAt"
  | "mfaLastStep"
  | "mfaFailedAttempts"
  | "mfaLockedUntil"
> {
  return {
    mfaEnabled: Boolean(row.mfa_enabled),
    mfaSecretEnc: row.mfa_secret_enc != null ? String(row.mfa_secret_enc) : null,
    mfaBackupHashes: parseBackupHashes(row.mfa_backup_hashes),
    mfaEnrolledAt: row.mfa_enrolled_at != null ? String(row.mfa_enrolled_at) : null,
    mfaLastStep:
      row.mfa_last_step != null && Number.isFinite(Number(row.mfa_last_step))
        ? Number(row.mfa_last_step)
        : null,
    mfaFailedAttempts: Number(row.mfa_failed_attempts ?? 0) || 0,
    mfaLockedUntil:
      row.mfa_locked_until != null ? String(row.mfa_locked_until) : null,
  };
}

export function mfaPublicStatus(user: {
  mfaEnabled?: boolean;
  mfaBackupHashes?: string[];
  mfaEnrolledAt?: string | null;
}): {
  mfaEnabled: boolean;
  backupCodesRemaining: number;
  enrolledAt: string | null;
} {
  return {
    mfaEnabled: Boolean(user.mfaEnabled),
    backupCodesRemaining: user.mfaBackupHashes?.length ?? 0,
    enrolledAt: user.mfaEnrolledAt ?? null,
  };
}

export async function getSiteUserMfaById(
  id: number
): Promise<SiteUserMfaRow | null> {
  const sql = getSql();
  if (!sql || !Number.isFinite(id) || id < 1) return null;
  try {
    await ensureSiteUsersSchema();
    const rows = await sql`
      SELECT id, name, email, role, password_hash, status, allowed_pages, admin_note,
             mfa_enabled, mfa_secret_enc, mfa_backup_hashes,
             mfa_enrolled_at::text AS mfa_enrolled_at,
             mfa_last_step, mfa_failed_attempts,
             mfa_locked_until::text AS mfa_locked_until,
             created_at::text AS created_at,
             decided_at::text AS decided_at,
             updated_at::text AS updated_at
      FROM site_users
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = (rows as Record<string, unknown>[])[0];
    if (!row) return null;
    const base = await getSiteUserById(id);
    if (!base) return null;
    return { ...base, ...mapMfaFields(row) };
  } catch {
    return null;
  }
}

function isDbLocked(lockedUntil: string | null): number {
  if (!lockedUntil) return 0;
  const until = Date.parse(lockedUntil);
  if (!Number.isFinite(until)) return 0;
  return Math.max(0, until - Date.now());
}

export async function getMfaDbLockRemainingMs(userId: number): Promise<number> {
  const user = await getSiteUserMfaById(userId);
  if (!user) return 0;
  return isDbLocked(user.mfaLockedUntil);
}

async function bumpMfaFailure(userId: number): Promise<void> {
  const sql = getSqlOrThrow();
  await sql`
    UPDATE site_users
    SET
      mfa_locked_until = CASE
        WHEN mfa_failed_attempts + 1 >= ${DB_LOCK_AFTER}
          THEN NOW() + interval '5 minutes'
        ELSE mfa_locked_until
      END,
      mfa_failed_attempts = CASE
        WHEN mfa_failed_attempts + 1 >= ${DB_LOCK_AFTER} THEN 0
        ELSE mfa_failed_attempts + 1
      END,
      updated_at = NOW()
    WHERE id = ${userId}
  `;
}

async function clearMfaFailure(userId: number): Promise<void> {
  const sql = getSqlOrThrow();
  await sql`
    UPDATE site_users
    SET mfa_failed_attempts = 0, mfa_locked_until = NULL, updated_at = NOW()
    WHERE id = ${userId}
  `;
}

export async function enableUserMfa(
  userId: number,
  plaintextSecret: string
): Promise<{ ok: true; backupCodes: string[] } | { ok: false; error: string }> {
  await ensureSiteUsersSchema();
  const user = await getSiteUserMfaById(userId);
  if (!user) return { ok: false, error: "User not found." };
  if (user.status !== "approved") {
    return { ok: false, error: "Account is not approved." };
  }

  const backupCodes = generateBackupCodes();
  const hashesJson = JSON.stringify(hashBackupCodes(backupCodes));
  const secretEnc = encryptSecret(plaintextSecret);
  const sql = getSqlOrThrow();
  await sql`
    UPDATE site_users
    SET
      mfa_enabled = true,
      mfa_secret_enc = ${secretEnc},
      mfa_backup_hashes = ${hashesJson},
      mfa_enrolled_at = NOW(),
      mfa_last_step = NULL,
      mfa_failed_attempts = 0,
      mfa_locked_until = NULL,
      updated_at = NOW()
    WHERE id = ${userId}
  `;
  return { ok: true, backupCodes };
}

export async function resetUserMfa(
  userId: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureSiteUsersSchema();
  const user = await getSiteUserById(userId);
  if (!user) return { ok: false, error: "User not found." };
  const sql = getSqlOrThrow();
  await sql`
    UPDATE site_users
    SET
      mfa_enabled = false,
      mfa_secret_enc = NULL,
      mfa_backup_hashes = '[]',
      mfa_enrolled_at = NULL,
      mfa_last_step = NULL,
      mfa_failed_attempts = 0,
      mfa_locked_until = NULL,
      updated_at = NOW()
    WHERE id = ${userId}
  `;
  return { ok: true };
}

export async function regenerateUserBackupCodes(
  userId: number
): Promise<{ ok: true; backupCodes: string[] } | { ok: false; error: string }> {
  await ensureSiteUsersSchema();
  const user = await getSiteUserMfaById(userId);
  if (!user) return { ok: false, error: "User not found." };
  if (!user.mfaEnabled) {
    return { ok: false, error: "Authenticator is not enrolled." };
  }
  const backupCodes = generateBackupCodes();
  const hashesJson = JSON.stringify(hashBackupCodes(backupCodes));
  const sql = getSqlOrThrow();
  await sql`
    UPDATE site_users
    SET mfa_backup_hashes = ${hashesJson}, updated_at = NOW()
    WHERE id = ${userId} AND mfa_enabled = true
  `;
  return { ok: true, backupCodes };
}

export type MfaVerifyResult =
  | { ok: true; method: "totp" | "backup" }
  | { ok: false; error: string; retryAfterSec?: number };

export async function verifyUserMfaCode(
  userId: number,
  code: string
): Promise<MfaVerifyResult> {
  await ensureSiteUsersSchema();
  const user = await getSiteUserMfaById(userId);
  if (!user || !user.mfaEnabled || !user.mfaSecretEnc) {
    return { ok: false, error: "Authenticator is not set up." };
  }

  const lockMs = isDbLocked(user.mfaLockedUntil);
  if (lockMs > 0) {
    return {
      ok: false,
      error: "Too many attempts. Try again in a few minutes.",
      retryAfterSec: Math.ceil(lockMs / 1000),
    };
  }

  const secret = decryptSecret(user.mfaSecretEnc);
  if (!secret) {
    return { ok: false, error: "Could not read authenticator secret. Ask Ann to reset MFA." };
  }

  const trimmed = String(code ?? "").trim();
  const totp = verifyTotpCode(secret, trimmed, {
    minExclusiveStep: user.mfaLastStep,
  });
  if (totp.ok) {
    const sql = getSqlOrThrow();
    await sql`
      UPDATE site_users
      SET
        mfa_last_step = ${totp.step},
        mfa_failed_attempts = 0,
        mfa_locked_until = NULL,
        updated_at = NOW()
      WHERE id = ${userId}
    `;
    return { ok: true, method: "totp" };
  }

  const backup = consumeBackupCode(trimmed, user.mfaBackupHashes);
  if (backup.ok) {
    const hashesJson = JSON.stringify(backup.remaining);
    const sql = getSqlOrThrow();
    await sql`
      UPDATE site_users
      SET
        mfa_backup_hashes = ${hashesJson},
        mfa_failed_attempts = 0,
        mfa_locked_until = NULL,
        updated_at = NOW()
      WHERE id = ${userId}
    `;
    return { ok: true, method: "backup" };
  }

  await bumpMfaFailure(userId);
  return { ok: false, error: "Invalid authenticator or backup code." };
}

/** Confirm a freshly generated secret during enrollment (before enable). */
export function verifyEnrollmentCode(
  plaintextSecret: string,
  code: string
): boolean {
  return verifyTotpCode(plaintextSecret, code).ok;
}

export type SiteUserListMfa = SiteUserRow & {
  mfaEnabled: boolean;
  backupCodesRemaining: number;
  mfaEnrolledAt: string | null;
};

export async function listSiteUsersWithMfa(): Promise<SiteUserListMfa[]> {
  const sql = getSql();
  if (!sql) return [];
  try {
    await ensureSiteUsersSchema();
    const users = await listSiteUsers();
    const rows = await sql`
      SELECT id, mfa_enabled, mfa_backup_hashes,
             mfa_enrolled_at::text AS mfa_enrolled_at
      FROM site_users
    `;
    const byId = new Map<number, Record<string, unknown>>();
    for (const row of rows as Record<string, unknown>[]) {
      byId.set(Number(row.id), row);
    }
    return users.map((user) => {
      const mfa = byId.get(user.id);
      const hashes = parseBackupHashes(mfa?.mfa_backup_hashes);
      return {
        ...user,
        mfaEnabled: Boolean(mfa?.mfa_enabled),
        backupCodesRemaining: hashes.length,
        mfaEnrolledAt:
          mfa?.mfa_enrolled_at != null ? String(mfa.mfa_enrolled_at) : null,
      };
    });
  } catch {
    return [];
  }
}

export { clearMfaFailure };
