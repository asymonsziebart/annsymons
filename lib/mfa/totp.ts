import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

export const MFA_ISSUER = "annsymons.com";
export const TOTP_DIGITS = 6;
export const TOTP_PERIOD_SEC = 30;
export const TOTP_ALGORITHM = "SHA1";

/** RFC 4648 base32 (no padding) for authenticator apps. */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(byteLength = 20): string {
  const bytes = randomBytes(byteLength);
  return encodeBase32(bytes);
}

export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(secret: string): Buffer {
  const cleaned = secret.replace(/=+$/g, "").toUpperCase().replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret: Buffer, counter: number, digits = TOTP_DIGITS): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", secret).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  const str = String(code % 10 ** digits);
  return str.padStart(digits, "0");
}

export function totpAt(
  secretBase32: string,
  unixSeconds: number,
  period = TOTP_PERIOD_SEC
): string {
  const counter = Math.floor(unixSeconds / period);
  return hotp(decodeBase32(secretBase32), counter);
}

export function currentTotpStep(
  unixSeconds = Math.floor(Date.now() / 1000),
  period = TOTP_PERIOD_SEC
): number {
  return Math.floor(unixSeconds / period);
}

/**
 * Verify a 6-digit code with ±1 step window.
 * Returns the matching timestep on success (for replay tracking), else null.
 */
export function verifyTotpCode(
  secretBase32: string,
  code: string,
  opts?: {
    nowSec?: number;
    period?: number;
    window?: number;
    /** Reject this step and earlier (already used). */
    minExclusiveStep?: number | null;
  }
): { ok: true; step: number } | { ok: false } {
  const normalized = String(code ?? "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return { ok: false };

  const nowSec = opts?.nowSec ?? Math.floor(Date.now() / 1000);
  const period = opts?.period ?? TOTP_PERIOD_SEC;
  const window = opts?.window ?? 1;
  const current = Math.floor(nowSec / period);
  const minExclusive =
    opts?.minExclusiveStep == null ? null : Number(opts.minExclusiveStep);

  const expectedBuf = Buffer.from(normalized, "utf8");
  for (let delta = -window; delta <= window; delta++) {
    const step = current + delta;
    if (minExclusive != null && step <= minExclusive) continue;
    const candidate = hotp(decodeBase32(secretBase32), step);
    const candidateBuf = Buffer.from(candidate, "utf8");
    if (
      candidateBuf.length === expectedBuf.length &&
      timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return { ok: true, step };
    }
  }
  return { ok: false };
}

export function buildOtpAuthUri(opts: {
  secret: string;
  accountName: string;
  issuer?: string;
}): string {
  const issuer = opts.issuer ?? MFA_ISSUER;
  const label = `${issuer}:${opts.accountName}`;
  const params = new URLSearchParams({
    secret: opts.secret.replace(/\s+/g, "").toUpperCase(),
    issuer,
    algorithm: TOTP_ALGORITHM,
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SEC),
  });
  return `otpauth://totp/${encodeURIComponent(label)}?${params.toString()}`;
}

/** Stable fingerprint of a secret without storing plaintext. */
export function secretFingerprint(secretBase32: string): string {
  return createHash("sha256")
    .update(secretBase32.replace(/\s+/g, "").toUpperCase())
    .digest("hex")
    .slice(0, 16);
}
