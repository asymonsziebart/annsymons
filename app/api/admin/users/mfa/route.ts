import { NextResponse } from "next/server";
import { isOwner } from "@/lib/auth";
import { getSiteUserById } from "@/lib/data/siteUsers";
import { resetUserMfa, getSiteUserMfaById, mfaPublicStatus } from "@/lib/data/siteUserMfa";

/** Owner can reset another user's MFA (lost device). */
export async function POST(request: Request) {
  if (!(await isOwner())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const id = Number(body?.id);
    if (!Number.isFinite(id) || id < 1) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }

    const user = await getSiteUserById(id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const result = await resetUserMfa(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const mfa = await getSiteUserMfaById(id);
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        ...(mfa
          ? mfaPublicStatus(mfa)
          : { mfaEnabled: false, backupCodesRemaining: 0, enrolledAt: null }),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Reset failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
