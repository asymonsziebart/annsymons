import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isLinkPreviewBot } from "@/lib/linkPreviewBots";
import {
  resolveSiteUserAccess,
  resolveSiteUserSession,
  SITE_USER_COOKIE,
} from "@/lib/siteUserEdge";

const MFA_PENDING_COOKIE = "mfa_pending";

async function allowProtectedPath(
  request: NextRequest,
  pathname: string
): Promise<"allow" | "login" | "forbidden"> {
  const siteCookie = request.cookies.get(SITE_USER_COOKIE)?.value;
  const site = await resolveSiteUserAccess(siteCookie, pathname);
  if (site === "allow") return "allow";
  if (site === "deny") return "forbidden";
  return "login";
}

function loginRedirect(request: NextRequest, pathname: string) {
  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
  const response = NextResponse.redirect(loginUrl);
  // Drop stale site-user cookies so Safari doesn't loop on /admin?denied=1.
  if (request.cookies.get(SITE_USER_COOKIE)?.value) {
    response.cookies.set(SITE_USER_COOKIE, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}

async function forbiddenRedirect(request: NextRequest) {
  const session = await resolveSiteUserSession(
    request.cookies.get(SITE_USER_COOKIE)?.value
  );
  // Games-only accounts never land on /admin — send them home to Time Travel.
  if (session.kind === "games") {
    return NextResponse.redirect(new URL("/games", request.url));
  }
  return NextResponse.redirect(new URL("/admin?denied=1", request.url));
}

function isMinecraftAnglesHost(host: string | null): boolean {
  const h = (host ?? "").split(":")[0]?.toLowerCase() ?? "";
  return (
    h === "minecraftangles.annsymons.com" ||
    h === "minecraftangles.localhost" ||
    h === "minecraftangles.127.0.0.1"
  );
}

const MINECRAFT_ANGLES_INDEX = "/minecraftangles/index.html";
const GAMES_INDEX = "/games/index.html";

function rewriteTo(request: NextRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.rewrite(url);
}

/** Public Angle Quest site — no login. Serves files under /minecraftangles. */
function minecraftAnglesRewrite(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  if (path === "/" || path === "/minecraftangles" || path === "/minecraftangles/") {
    return rewriteTo(request, MINECRAFT_ANGLES_INDEX);
  }
  if (
    path.startsWith("/minecraftangles/") ||
    path.startsWith("/_next") ||
    path.startsWith("/api")
  ) {
    return NextResponse.next();
  }
  return rewriteTo(request, `/minecraftangles${path}`);
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const host = request.headers.get("host");

  // Subdomain for Angela's game — always public, never behind admin login.
  if (isMinecraftAnglesHost(host)) {
    return minecraftAnglesRewrite(request);
  }
  // Public folders don't serve index.html on their own.
  if (path === "/minecraftangles" || path === "/minecraftangles/") {
    return rewriteTo(request, MINECRAFT_ANGLES_INDEX);
  }

  if (path.startsWith("/games")) {
    // /games/play/* is a Next.js route (JWT redirect); still auth-gated.
    const decision = await allowProtectedPath(request, path);
    if (decision === "login") return loginRedirect(request, path);
    if (decision === "forbidden") return forbiddenRedirect(request);
    // Serve the desktop at both /games and /games/. Do NOT 308 to a trailing
    // slash — Next strips trailingSlash by default and that loops with a
    // /games → /games/ redirect. Assets must use absolute /games/… hrefs.
    if (path === "/games" || path === "/games/") {
      return rewriteTo(request, GAMES_INDEX);
    }
    return NextResponse.next();
  }

  if (path.startsWith("/tasks")) {
    if (path === "/tasks/login") {
      // Legacy password page → email + MFA login.
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("next", "/tasks");
      return NextResponse.redirect(url);
    }
    const site = await resolveSiteUserAccess(
      request.cookies.get(SITE_USER_COOKIE)?.value,
      path
    );
    if (site === "allow") return NextResponse.next();
    if (site === "deny") return forbiddenRedirect(request);
    return loginRedirect(request, path);
  }

  if (path.startsWith("/statephotos") || path.startsWith("/archery")) {
    const decision = await allowProtectedPath(request, path);
    if (decision === "allow") return NextResponse.next();
    if (decision === "forbidden") return forbiddenRedirect(request);
    return loginRedirect(request, path);
  }

  if (path.startsWith("/blog")) {
    const decision = await allowProtectedPath(request, path);
    if (decision === "allow") return NextResponse.next();
    if (decision === "forbidden") return forbiddenRedirect(request);
    return loginRedirect(request, path);
  }

  // Security settings: any fully authenticated site user (post-MFA).
  // Games-only accounts are password-only and must not open MFA settings.
  if (path === "/admin/security" || path.startsWith("/admin/security/")) {
    const session = await resolveSiteUserSession(
      request.cookies.get(SITE_USER_COOKIE)?.value
    );
    if (session.kind === "owner" || session.kind === "member") {
      return NextResponse.next();
    }
    if (session.kind === "games") return forbiddenRedirect(request);
    return loginRedirect(request, path);
  }

  if (!path.startsWith("/admin") || path === "/admin/login") {
    return NextResponse.next();
  }
  if (
    path === "/admin/truck-fund" &&
    isLinkPreviewBot(request.headers.get("user-agent"))
  ) {
    return NextResponse.next();
  }

  // Manage Users: owner email session only (post-MFA).
  if (path === "/admin/users" || path.startsWith("/admin/users/")) {
    const siteCookie = request.cookies.get(SITE_USER_COOKIE)?.value;
    const session = await resolveSiteUserSession(siteCookie);
    if (session.kind === "owner") return NextResponse.next();
    if (session.kind === "member" || session.kind === "games") {
      return forbiddenRedirect(request);
    }
    return loginRedirect(request, path);
  }

  const decision = await allowProtectedPath(request, path);
  if (decision === "allow") return NextResponse.next();
  if (decision === "forbidden") return forbiddenRedirect(request);

  // Pending MFA must not unlock protected pages (cookie alone is not enough).
  if (request.cookies.get(MFA_PENDING_COOKIE)?.value) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", `${path}${request.nextUrl.search}`);
    loginUrl.searchParams.set("mfa", "1");
    return NextResponse.redirect(loginUrl);
  }

  return loginRedirect(request, path);
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/tasks",
    "/tasks/:path*",
    "/games",
    "/games/:path*",
    "/statephotos",
    "/statephotos/:path*",
    "/archery",
    "/archery/:path*",
    "/blog",
    "/blog/:path*",
    // Angle Quest (also used when Host is minecraftangles.annsymons.com)
    "/",
    "/minecraftangles",
    "/minecraftangles/:path*",
    "/guide.html",
    "/parent.html",
    "/app.js",
    "/style.css",
  ],
};
