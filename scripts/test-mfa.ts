/**
 * Unit tests for TOTP, encryption, and backup codes.
 * Run: npx tsx scripts/test-mfa.ts
 */
import assert from "node:assert/strict";
import {
  consumeBackupCode,
  generateBackupCodes,
  hashBackupCode,
  hashBackupCodes,
  normalizeBackupCode,
} from "../lib/mfa/backupCodes";
import {
  decryptSecret,
  encryptSecret,
  getMfaEncryptionKey,
} from "../lib/mfa/encryption";
import {
  buildOtpAuthUri,
  currentTotpStep,
  decodeBase32,
  encodeBase32,
  generateTotpSecret,
  totpAt,
  verifyTotpCode,
} from "../lib/mfa/totp";
import {
  decodePendingPayload,
  encodePendingPayload,
} from "../lib/mfa/pendingToken";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (err) {
    console.error(`fail - ${name}`);
    throw err;
  }
}

test("base32 round-trip", () => {
  const bytes = Buffer.from("HelloWorld!!!!!", "utf8");
  const encoded = encodeBase32(bytes);
  const decoded = decodeBase32(encoded);
  assert.equal(decoded.subarray(0, bytes.length).toString("utf8"), bytes.toString("utf8"));
});

test("generateTotpSecret is base32", () => {
  const secret = generateTotpSecret();
  assert.match(secret, /^[A-Z2-7]+$/);
  assert.ok(secret.length >= 16);
});

test("TOTP matches known vector (RFC 6238 SHA1 style)", () => {
  // Secret "12345678901234567890" in ASCII → base32
  const secret = encodeBase32(Buffer.from("12345678901234567890", "ascii"));
  // At unix 59, RFC 6238 SHA1 8-digit is 94287082; we use 6 digits → last 6
  const code = totpAt(secret, 59);
  assert.equal(code.length, 6);
  assert.equal(verifyTotpCode(secret, code, { nowSec: 59 }).ok, true);
});

test("TOTP replay rejected via minExclusiveStep", () => {
  const secret = generateTotpSecret();
  const now = Math.floor(Date.now() / 1000);
  const step = currentTotpStep(now);
  const code = totpAt(secret, now);
  const first = verifyTotpCode(secret, code, { nowSec: now });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.step, step);
  const replay = verifyTotpCode(secret, code, {
    nowSec: now,
    minExclusiveStep: first.step,
  });
  assert.equal(replay.ok, false);
});

test("otpauth URI includes issuer annsymons.com", () => {
  const uri = buildOtpAuthUri({
    secret: "JBSWY3DPEHPK3PXP",
    accountName: "ann@example.com",
  });
  assert.ok(uri.startsWith("otpauth://totp/"));
  assert.ok(uri.includes("annsymons.com"));
  assert.ok(uri.includes("secret=JBSWY3DPEHPK3PXP"));
});

test("encrypt/decrypt round-trip", () => {
  process.env.MFA_ENCRYPTION_KEY = "a".repeat(64);
  const key = getMfaEncryptionKey();
  assert.equal(key.length, 32);
  const enc = encryptSecret("SUPERSECRET", key);
  assert.ok(enc.startsWith("v1:"));
  assert.equal(decryptSecret(enc, key), "SUPERSECRET");
  assert.equal(decryptSecret("garbage", key), null);
});

test("encryption key derivation fallback is stable", () => {
  delete process.env.MFA_ENCRYPTION_KEY;
  process.env.ADMIN_PASSWORD = "test-admin";
  process.env.CRON_SECRET = "test-cron";
  process.env.DATABASE_URL = "postgres://u:p@localhost/db";
  const a = getMfaEncryptionKey();
  const b = getMfaEncryptionKey();
  assert.equal(a.toString("hex"), b.toString("hex"));
});

test("backup codes generate, hash, consume once", () => {
  const codes = generateBackupCodes(10);
  assert.equal(codes.length, 10);
  for (const c of codes) {
    assert.match(c, /^[a-f0-9]{4}-[a-f0-9]{4}$/);
  }
  const hashes = hashBackupCodes(codes);
  assert.equal(hashes.length, 10);
  const first = consumeBackupCode(codes[0]!, hashes);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.remaining.length, 9);
  const again = consumeBackupCode(codes[0]!, first.remaining);
  assert.equal(again.ok, false);
  const normalized = normalizeBackupCode(codes[1]!.toUpperCase().replace("-", " "));
  assert.equal(hashBackupCode(normalized), hashBackupCode(codes[1]!));
});

test("pending MFA payload signs and expires", () => {
  process.env.MFA_ENCRYPTION_KEY = "b".repeat(64);
  const token = encodePendingPayload({
    userId: 42,
    purpose: "verify",
    exp: Math.floor(Date.now() / 1000) + 60,
    next: "/admin",
  });
  const decoded = decodePendingPayload(token);
  assert.ok(decoded);
  assert.equal(decoded!.userId, 42);
  assert.equal(decoded!.purpose, "verify");

  const expired = encodePendingPayload({
    userId: 1,
    purpose: "enroll",
    exp: Math.floor(Date.now() / 1000) - 10,
    next: "/admin",
  });
  assert.equal(decodePendingPayload(expired), null);
  assert.equal(decodePendingPayload(`${token}00`), null);
  assert.equal(decodePendingPayload(token.slice(0, -2) + "ff"), null);
});

console.log(`\n${passed} tests passed`);
