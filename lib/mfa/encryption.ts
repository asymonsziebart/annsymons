import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const VERSION = "v1";
const ALGO = "aes-256-gcm";

/**
 * 32-byte key for AES-256-GCM.
 * Prefer MFA_ENCRYPTION_KEY (64-char hex, base64, or any passphrase).
 * Falls back to a deterministic derivation from existing server secrets so
 * production keeps working before the new env var is set.
 */
export function getMfaEncryptionKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    try {
      const b64 = Buffer.from(raw, "base64");
      if (b64.length === 32) return b64;
    } catch {
      /* treat as passphrase */
    }
    return createHash("sha256").update(`mfa-key:${raw}`).digest();
  }

  const material = [
    process.env.ADMIN_PASSWORD?.trim() || "",
    process.env.CRON_SECRET?.trim() || "",
    process.env.DATABASE_URL?.trim() || "",
    "annsymons-mfa-v1",
  ].join("|");

  return createHash("sha256").update(material).digest();
}

/** Encrypt plaintext → `v1:<ivHex>:<tagHex>:<cipherHex>`. */
export function encryptSecret(plaintext: string, key = getMfaEncryptionKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(
  payload: string,
  key = getMfaEncryptionKey()
): string | null {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  const [, ivHex, tagHex, dataHex] = parts;
  if (!ivHex || !tagHex || !dataHex) return null;
  try {
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const data = Buffer.from(dataHex, "hex");
    const decipher = createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString(
      "utf8"
    );
  } catch {
    return null;
  }
}
