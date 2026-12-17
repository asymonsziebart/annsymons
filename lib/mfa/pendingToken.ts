import { createHmac, timingSafeEqual } from "crypto";
import { getMfaEncryptionKey } from "@/lib/mfa/encryption";

export type MfaPendingPurpose = "enroll" | "verify";

export type MfaPendingPayload = {
  userId: number;
  purpose: MfaPendingPurpose;
  exp: number;
  /** Destination after MFA completes */
  next: string;
};

function signingKey(): Buffer {
  return createHmac("sha256", getMfaEncryptionKey())
    .update("annsymons-mfa-pending-v1")
    .digest();
}

function sign(body: string): string {
  return createHmac("sha256", signingKey()).update(body).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false;
  if (a.length !== b.length || a.length % 2 !== 0) return false;
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export function encodePendingPayload(payload: MfaPendingPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodePendingPayload(
  token: string | undefined | null
): MfaPendingPayload | null {
  if (!token || typeof token !== "string") return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqualHex(sign(body), sig)) return null;
  try {
    const raw = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as MfaPendingPayload;
    if (
      !raw ||
      typeof raw.userId !== "number" ||
      !Number.isFinite(raw.userId) ||
      raw.userId < 1 ||
      (raw.purpose !== "enroll" && raw.purpose !== "verify") ||
      typeof raw.exp !== "number" ||
      typeof raw.next !== "string"
    ) {
      return null;
    }
    if (raw.exp < Math.floor(Date.now() / 1000)) return null;
    if (!raw.next.startsWith("/")) return null;
    return raw;
  } catch {
    return null;
  }
}
