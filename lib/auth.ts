import {
  getSiteUserSession,
} from "@/lib/siteUserAuth";
import { pathIsAllowed } from "@/lib/admin/pageAccess";
import type { SiteUserRow } from "@/lib/data/siteUsers";

const COOKIE_NAME = "admin_session";

/**
 * Legacy shared-password admin cookie helpers.
 * Password-only cookies no longer grant access; MFA-backed site_user_session is required.
 * These remain so logout can clear stale cookies after deploy.
 */
export async function setAdminSession(_plainPassword?: string): Promise<void> {
  void _plainPassword;
  // No-op: MFA-less admin_session must not be issued.
}

export async function clearAdminSession(): Promise<void> {
  const { cookies } = await import("next/headers");
  const c = await cookies();
  c.delete(COOKIE_NAME);
}

/** Always false — shared password cookies are retired. */
export async function isSharedAdmin(): Promise<boolean> {
  return false;
}

export async function isAdmin(): Promise<boolean> {
  if (await isOwner()) return true;
  const user = await getSiteUserSession();
  // Games-only accounts are signed in but must never see admin chrome.
  return user != null && user.role === "member";
}

/**
 * Super admin: approved site user with role=owner after MFA.
 * Env-password cookies alone no longer count as owner.
 */
export async function isOwner(): Promise<boolean> {
  const user = await getSiteUserSession();
  return user?.role === "owner";
}

/** Time Travel / family games desktop. */
export async function canAccessGames(): Promise<boolean> {
  const user = await getSiteUserSession();
  if (!user) return false;
  return (
    user.role === "owner" || user.role === "member" || user.role === "games"
  );
}

export type AccessContext =
  | { kind: "owner"; user: SiteUserRow }
  | { kind: "site-user"; user: SiteUserRow }
  | { kind: "games"; user: SiteUserRow }
  | { kind: "none" };

export async function getAccessContext(): Promise<AccessContext> {
  const user = await getSiteUserSession();
  if (user?.role === "owner") return { kind: "owner", user };
  if (user?.role === "games") return { kind: "games", user };
  if (user) return { kind: "site-user", user };
  return { kind: "none" };
}

export async function canAccessPath(pathname: string): Promise<boolean> {
  const ctx = await getAccessContext();
  if (ctx.kind === "owner") return true;
  if (ctx.kind === "games") {
    return pathname === "/games" || pathname.startsWith("/games/");
  }
  if (ctx.kind === "site-user") {
    if (pathname === "/games" || pathname.startsWith("/games/")) return true;
    return pathIsAllowed(pathname, ctx.user.allowedPages);
  }
  return false;
}

export async function getVisibleAdminHrefs(): Promise<string[] | null> {
  const ctx = await getAccessContext();
  if (ctx.kind === "owner") return null;
  if (ctx.kind === "site-user") return ctx.user.allowedPages;
  return [];
}

export async function canUseAdminApi(pageHref: string): Promise<boolean> {
  if (await isOwner()) return true;
  const user = await getSiteUserSession();
  if (!user || user.role === "games") return false;
  return user.allowedPages.includes(pageHref);
}

/** @deprecated */
export function getAdminTokenForMiddleware(): string {
  return "";
}
