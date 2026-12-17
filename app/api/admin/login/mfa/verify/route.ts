import { NextResponse } from "next/server";
import { getSiteUserById } from "@/lib/data/siteUsers";
import {
  getMfaDbLockRemainingMs,
  verifyUserMfaCode,
} from "@/lib/data/siteUserMfa";
import { firstAllowedPath } from "@/lib/admin/pageAccess";
import {
  clearMfaPendingSession,
  getMfaPendingSession,
} from "@/lib/mfa/pendingSession";
import { setSiteUserSession, clearSiteUserSession } from "@/lib/siteUserAuth";
import { clearAdminSession } from "@/lib/auth";
import { clearTasksSession } from "@/lib/tasksAuth";
import {
  assertMfaNotRateLimited,
  clearMfaFailures,
  recordMfaFailure,
} from "@/lib/mfa/rateLimit";

function clientIp(request: Request): string | null {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null
  );
}

export async function POST(request: Request) {
  try {
    const pending = await getMfaPendingSession();
    if (!pending || pending.purpose !== "verify") {
      return NextResponse.json(
        { error: "Sign in with your email and password first." },
        { status: 401 }
      );
    }

    const ip = clientIp(request);
    const mem = assertMfaNotRateLimited(pending.userId, ip);
    if (!mem.ok) {
      return NextResponse.json(
        {
          error: "Too many attempts. Try again shortly.",
          retryAfterSec: mem.retryAfterSec,
        },
        { status: 429 }
      );
    }

    const dbLock = await getMfaDbLockRemainingMs(pending.userId);
    if (dbLock > 0) {
      return NextResponse.json(
        {
          error: "Too many attempts. Try again in a few minutes.",
          retryAfterSec: Math.ceil(dbLock / 1000),
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const code = String(body?.code ?? "");
    const result = await verifyUserMfaCode(pending.userId, code);
    if (!result.ok) {
      recordMfaFailure(pending.userId, ip);
      return NextResponse.json(
        {
          error: result.error,
          retryAfterSec: result.retryAfterSec,
        },
        { status: result.retryAfterSec ? 429 : 401 }
      );
    }

    const user = await getSiteUserById(pending.userId);
    if (!user || user.status !== "approved") {
      await clearMfaPendingSession();
      return NextResponse.json({ error: "Account not available." }, { status: 401 });
    }

    clearMfaFailures(pending.userId, ip);
    await clearAdminSession();
    await clearTasksSession();
    await clearSiteUserSession();
    await setSiteUserSession(user);
    await clearMfaPendingSession();

    const next =
      user.role === "owner"
        ? pending.next || "/admin"
        : pending.next && pending.next !== "/admin"
          ? pending.next
          : firstAllowedPath(user.allowedPages);

    return NextResponse.json({
      ok: true,
      method: result.method,
      next,
      kind: user.role === "owner" ? "owner" : "site-user",
    });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
