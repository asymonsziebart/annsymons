import { cookies } from "next/headers";
import {
  authenticateSiteUser,
  getSiteUserById,
  type SiteUserAuthRow,
  type SiteUserRow,
} from "@/lib/data/siteUsers";
import { getSiteUserMfaById } from "@/lib/data/siteUserMfa";
import {
  encodeSiteUserCookie,
  sessionTokenForUser,
  SITE_USER_COOKIE,
} from "@/lib/siteUserSessionToken";
import { parseSiteUserCookie } from "@/lib/siteUserCookieParse";
import { getSql } from "@/lib/db";
import {
  ensureOwnerAccount,
  getOwnerEmail,
  getOwnerLoginPassword,
  syncOwnerPasswordFromAdminEnv,
} from "@/lib/ownerAccount";

export { SITE_USER_COOKIE };

export async function setSiteUserSession(user: SiteUserAuthRow): Promise<void> {
  const c = await cookies();
  c.set(SITE_USER_COOKIE, encodeSiteUserCookie(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 14,
    path: "/",
  });
}

export async function clearSiteUserSession(): Promise<void> {
  const c = await cookies();
  c.delete(SITE_USER_COOKIE);
}

export async function getSiteUserSession(): Promise<SiteUserRow | null> {
  const c = await cookies();
  const parsed = parseSiteUserCookie(c.get(SITE_USER_COOKIE)?.value);
  if (!parsed) return null;
  const user = await getSiteUserById(parsed.id);
  if (!user) return null;
  if (user.status !== "approved") return null;
  if (sessionTokenForUser(user) !== parsed.token) return null;
  if (
    user.role !== "owner" &&
    user.role !== "games" &&
    user.allowedPages.length === 0
  ) {
    return null;
  }
  // Games accounts are password-only (no MFA). Everyone else requires enrolled MFA.
  if (user.role !== "games") {
    const mfa = await getSiteUserMfaById(user.id);
    if (!mfa?.mfaEnabled) return null;
  }
  const { passwordHash: _, ...safe } = user;
  void _;
  return safe;
}

export type PasswordLoginResult =
  | {
      ok: true;
      user: SiteUserAuthRow;
      mfaEnabled: boolean;
    }
  | { ok: false; error: string };

/**
 * Email + password check for site accounts. Does NOT set a session cookie.
 * Caller must complete MFA enrollment or verification before setSiteUserSession.
 */
export async function authenticateSiteUserPassword(
  email: string,
  password: string
): Promise<PasswordLoginResult> {
  const normalized = email.trim().toLowerCase();
  const isOwnerEmail = normalized === getOwnerEmail();
  const ownerPassword = getOwnerLoginPassword();
  const ownerPasswordMatches =
    isOwnerEmail && Boolean(ownerPassword) && password === ownerPassword;

  if (isOwnerEmail) {
    if (!getSql()) {
      return {
        ok: false,
        error:
          "Database is not configured (DATABASE_URL). Ask for help setting Neon.",
      };
    }
    if (!ownerPassword) {
      return {
        ok: false,
        error: "ADMIN_PASSWORD is not set on the server.",
      };
    }

    await ensureOwnerAccount();
    if (ownerPasswordMatches) {
      await syncOwnerPasswordFromAdminEnv();
    }

    let result = await authenticateSiteUser(email, password);
    if (!result.ok && ownerPasswordMatches) {
      await ensureOwnerAccount();
      await syncOwnerPasswordFromAdminEnv();
      result = await authenticateSiteUser(email, password);
    }

    if (!result.ok) {
      return {
        ok: false,
        error: ownerPasswordMatches
          ? "Owner account could not be signed in from the database. Check Neon."
          : result.error,
      };
    }

    const mfa = await getSiteUserMfaById(result.user.id);
    return {
      ok: true,
      user: result.user,
      mfaEnabled: Boolean(mfa?.mfaEnabled),
    };
  }

  const result = await authenticateSiteUser(email, password);
  if (!result.ok) return result;
  const mfa = await getSiteUserMfaById(result.user.id);
  return {
    ok: true,
    user: result.user,
    mfaEnabled: Boolean(mfa?.mfaEnabled),
  };
}

/**
 * @deprecated Prefer authenticateSiteUserPassword + MFA APIs.
 * Kept for callers that previously expected an immediate session — now refused.
 */
export async function loginSiteUser(
  email: string,
  password: string
): Promise<
  | { ok: true; user: SiteUserRow; mfaEnabled: boolean }
  | { ok: false; error: string }
> {
  const result = await authenticateSiteUserPassword(email, password);
  if (!result.ok) return result;
  const { passwordHash: _, ...safe } = result.user;
  void _;
  return { ok: true, user: safe, mfaEnabled: result.mfaEnabled };
}
