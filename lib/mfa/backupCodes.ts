import { createHash, randomBytes, timingSafeEqual } from "crypto";

export const BACKUP_CODE_COUNT = 10;
const CODE_BYTES = 4; // 8 hex chars → xxxx-xxxx

/** Generate plaintext single-use backup codes (shown once). */
export function generateBackupCodes(count = BACKUP_CODE_COUNT): string[] {
  const codes: string[] = [];
  const seen = new Set<string>();
  while (codes.length < count) {
    const hex = randomBytes(CODE_BYTES).toString("hex");
    const code = `${hex.slice(0, 4)}-${hex.slice(4)}`;
    if (seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  return codes;
}

export function normalizeBackupCode(raw: string): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-f0-9]/g, "");
}

/** Hash a backup code for storage (SHA-256 of normalized form). */
export function hashBackupCode(plain: string): string {
  const normalized = normalizeBackupCode(plain);
  return createHash("sha256").update(`annsymons-mfa-backup:${normalized}`).digest("hex");
}

export function parseBackupHashes(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String).filter((h) => /^[0-9a-f]{64}$/i.test(h));
  }
  if (typeof value === "string") {
    try {
      return parseBackupHashes(JSON.parse(value));
    } catch {
      return [];
    }
  }
  return [];
}

export function hashBackupCodes(codes: string[]): string[] {
  return codes.map(hashBackupCode);
}

/**
 * Check a candidate against hashed codes.
 * Returns remaining hashes with the matched one removed, or null if no match.
 */
export function consumeBackupCode(
  plain: string,
  hashes: string[]
): { ok: true; remaining: string[] } | { ok: false } {
  const candidate = hashBackupCode(plain);
  const candidateBuf = Buffer.from(candidate, "hex");
  let matchedIndex = -1;
  for (let i = 0; i < hashes.length; i++) {
    const stored = hashes[i];
    if (!stored) continue;
    try {
      const storedBuf = Buffer.from(stored, "hex");
      if (
        storedBuf.length === candidateBuf.length &&
        timingSafeEqual(storedBuf, candidateBuf)
      ) {
        matchedIndex = i;
        break;
      }
    } catch {
      /* skip bad hash */
    }
  }
  if (matchedIndex < 0) return { ok: false };
  return {
    ok: true,
    remaining: hashes.filter((_, i) => i !== matchedIndex),
  };
}

export function backupCodesRemaining(hashes: string[]): number {
  return hashes.length;
}
