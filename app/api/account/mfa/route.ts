import { NextResponse } from "next/server";
import { getSiteUserSession } from "@/lib/siteUserAuth";
import {
  getSiteUserMfaById,
  mfaPublicStatus,
  regenerateUserBackupCodes,
  resetUserMfa,
  verifyUserMfaCode,
} from "@/lib/data/siteUserMfa";
import { verifyPassword } from "@/lib/passwordHash";
import { getSiteUserById } from "@/lib/data/siteUsers";
import { clearSiteUserSession } from "@/lib/siteUserAuth";
import {
  clearMfaPendingSession,
  setMfaPendingSession,
} from "@/lib/mfa/pendingSession";

async function requireSessionUser() {
  const session = await getSiteUserSession();
  if (!session) return null;
  return session;
}

export async function GET() {
  const session = await requireSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const mfa = await getSiteUserMfaById(session.id);
  if (!mfa) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    ...mfaPublicStatus(mfa),
    email: session.email,
    name: session.name,
  });
}

/**
 * Manage own MFA:
 * - action: "regenerate-backup" — requires password or current MFA code
 * - action: "reset" — clears MFA and forces re-enrollment (ends session into pending enroll)
 */
export async function POST(request: Request) {
  const session = await requireSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = String(body?.action ?? "");
    const password = typeof body?.password === "string" ? body.password : "";
    const code = typeof body?.code === "string" ? body.code : "";

    const authUser = await getSiteUserById(session.id);
    if (!authUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let reauthed = false;
    if (password) {
      reauthed = verifyPassword(password, authUser.passwordHash);
    }
    if (!reauthed && code) {
      const verified = await verifyUserMfaCode(session.id, code);
      reauthed = verified.ok;
    }
    if (!reauthed) {
      return NextResponse.json(
        { error: "Confirm with your password or a current authenticator / backup code." },
        { status: 401 }
      );
    }

    if (action === "regenerate-backup") {
      const result = await regenerateUserBackupCodes(session.id);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, backupCodes: result.backupCodes });
    }

    if (action === "reset") {
      const result = await resetUserMfa(session.id);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      await clearSiteUserSession();
      await clearMfaPendingSession();
      await setMfaPendingSession(session.id, "enroll", "/admin/security");
      return NextResponse.json({
        ok: true,
        mfaSetup: true,
        next: "/admin/login?mfa=1&next=/admin/security",
      });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
