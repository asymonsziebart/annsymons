import { NextResponse } from "next/server";
import { getSiteUserById } from "@/lib/data/siteUsers";
import {
  enableUserMfa,
  getSiteUserMfaById,
  verifyEnrollmentCode,
} from "@/lib/data/siteUserMfa";
import { firstAllowedPath } from "@/lib/admin/pageAccess";
import {
  clearMfaEnrollSecret,
  clearMfaPendingSession,
  getMfaEnrollSecret,
  getMfaPendingSession,
  setMfaEnrollSecret,
} from "@/lib/mfa/pendingSession";
import { buildOtpAuthUri, generateTotpSecret } from "@/lib/mfa/totp";
import { otpAuthQrDataUrl } from "@/lib/mfa/qr";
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

/** Start enrollment: return QR + manual key (requires pending enroll session). */
export async function GET() {
  try {
    const pending = await getMfaPendingSession();
    if (!pending || pending.purpose !== "enroll") {
      return NextResponse.json(
        { error: "Sign in with your email and password first." },
        { status: 401 }
      );
    }

    const user = await getSiteUserById(pending.userId);
    if (!user || user.status !== "approved") {
      await clearMfaPendingSession();
      return NextResponse.json({ error: "Account not available." }, { status: 401 });
    }

    const existing = await getSiteUserMfaById(user.id);
    if (existing?.mfaEnabled) {
      return NextResponse.json(
        { error: "Authenticator is already set up. Enter a code instead." },
        { status: 400 }
      );
    }

    const secret = generateTotpSecret();
    await setMfaEnrollSecret(secret);
    const otpauthUri = buildOtpAuthUri({
      secret,
      accountName: user.email,
    });
    const qrDataUrl = await otpAuthQrDataUrl(otpauthUri);

    return NextResponse.json({
      ok: true,
      secret,
      otpauthUri,
      qrDataUrl,
      email: user.email,
      issuer: "annsymons.com",
    });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

/** Confirm first TOTP code, enable MFA, return backup codes + full session. */
export async function POST(request: Request) {
  try {
    const pending = await getMfaPendingSession();
    if (!pending || pending.purpose !== "enroll") {
      return NextResponse.json(
        { error: "Sign in with your email and password first." },
        { status: 401 }
      );
    }

    const ip = clientIp(request);
    const rate = assertMfaNotRateLimited(pending.userId, ip);
    if (!rate.ok) {
      return NextResponse.json(
        {
          error: "Too many attempts. Try again shortly.",
          retryAfterSec: rate.retryAfterSec,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const code = String(body?.code ?? "");
    const secret = await getMfaEnrollSecret();
    if (!secret) {
      return NextResponse.json(
        { error: "Setup expired. Reload the QR code and try again." },
        { status: 400 }
      );
    }

    if (!verifyEnrollmentCode(secret, code)) {
      recordMfaFailure(pending.userId, ip);
      return NextResponse.json(
        { error: "That code didn’t match. Check your authenticator app and try again." },
        { status: 401 }
      );
    }

    const enabled = await enableUserMfa(pending.userId, secret);
    if (!enabled.ok) {
      return NextResponse.json({ error: enabled.error }, { status: 400 });
    }

    const user = await getSiteUserById(pending.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    clearMfaFailures(pending.userId, ip);
    await clearAdminSession();
    await clearTasksSession();
    await clearSiteUserSession();
    await setSiteUserSession(user);
    await clearMfaEnrollSecret();
    await clearMfaPendingSession();

    const next =
      user.role === "owner" ? pending.next || "/admin" : firstAllowedPath(user.allowedPages);

    return NextResponse.json({
      ok: true,
      backupCodes: enabled.backupCodes,
      next,
      kind: user.role === "owner" ? "owner" : "site-user",
    });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
