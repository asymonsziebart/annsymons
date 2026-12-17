import { cookies } from "next/headers";
import { encryptSecret, decryptSecret } from "@/lib/mfa/encryption";
import {
  encodePendingPayload,
  decodePendingPayload,
  type MfaPendingPayload,
  type MfaPendingPurpose,
} from "@/lib/mfa/pendingToken";

export const MFA_PENDING_COOKIE = "mfa_pending";
export const MFA_ENROLL_SECRET_COOKIE = "mfa_enroll_secret";

export type { MfaPendingPayload, MfaPendingPurpose };
export { encodePendingPayload, decodePendingPayload };

const PENDING_TTL_SEC = 60 * 10; // 10 minutes
const COOKIE_PATH = "/";

function cookieSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

export async function setMfaPendingSession(
  userId: number,
  purpose: MfaPendingPurpose,
  nextPath: string
): Promise<void> {
  const next = nextPath.startsWith("/") ? nextPath : "/admin";
  const payload: MfaPendingPayload = {
    userId,
    purpose,
    exp: Math.floor(Date.now() / 1000) + PENDING_TTL_SEC,
    next,
  };
  const c = await cookies();
  c.set(MFA_PENDING_COOKIE, encodePendingPayload(payload), {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    maxAge: PENDING_TTL_SEC,
    path: COOKIE_PATH,
  });
}

export async function getMfaPendingSession(): Promise<MfaPendingPayload | null> {
  const c = await cookies();
  return decodePendingPayload(c.get(MFA_PENDING_COOKIE)?.value);
}

export async function clearMfaPendingSession(): Promise<void> {
  const c = await cookies();
  c.delete(MFA_PENDING_COOKIE);
  c.delete(MFA_ENROLL_SECRET_COOKIE);
}

export async function setMfaEnrollSecret(plaintextSecret: string): Promise<void> {
  const c = await cookies();
  c.set(MFA_ENROLL_SECRET_COOKIE, encryptSecret(plaintextSecret), {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    maxAge: PENDING_TTL_SEC,
    path: COOKIE_PATH,
  });
}

export async function getMfaEnrollSecret(): Promise<string | null> {
  const c = await cookies();
  const raw = c.get(MFA_ENROLL_SECRET_COOKIE)?.value;
  if (!raw) return null;
  return decryptSecret(raw);
}

export async function clearMfaEnrollSecret(): Promise<void> {
  const c = await cookies();
  c.delete(MFA_ENROLL_SECRET_COOKIE);
}
