import { NextResponse } from "next/server";
import { clearAdminSession } from "@/lib/auth";
import { clearTasksSession } from "@/lib/tasksAuth";
import {
  authenticateSiteUserPassword,
  clearSiteUserSession,
} from "@/lib/siteUserAuth";
import { setMfaPendingSession, clearMfaPendingSession } from "@/lib/mfa/pendingSession";
import { getOwnerEmail } from "@/lib/ownerAccount";
import { ensureSiteUsersSchema } from "@/lib/data/ensureSiteUsersSchema";

function safeNext(raw: unknown): string {
  if (typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/admin";
}

export async function POST(request: Request) {
  try {
    await ensureSiteUsersSchema();
    const body = await request.json();
    const username = String(body?.username ?? body?.email ?? "").trim();
    const password = String(body?.password ?? "");
    const nextPath = safeNext(body?.next);

    if (!username || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    // Clear any prior sessions before MFA — never issue full access on password alone.
    await clearAdminSession();
    await clearTasksSession();
    await clearSiteUserSession();
    await clearMfaPendingSession();

    const result = await authenticateSiteUserPassword(username, password);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error || "Invalid email or password.",
          hint:
            username.toLowerCase() === getOwnerEmail()
              ? "Use your owner email and ADMIN_PASSWORD (or TASKS_PASSWORD if that is what you use)."
              : undefined,
        },
        { status: 401 }
      );
    }

    const purpose = result.mfaEnabled ? "verify" : "enroll";
    await setMfaPendingSession(result.user.id, purpose, nextPath);

    return NextResponse.json({
      ok: true,
      mfaRequired: true,
      mfaSetup: !result.mfaEnabled,
      kind: result.user.role === "owner" ? "owner" : "site-user",
      next: nextPath,
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
