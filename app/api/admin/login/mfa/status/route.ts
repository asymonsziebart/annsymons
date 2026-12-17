import { NextResponse } from "next/server";
import { getSiteUserById } from "@/lib/data/siteUsers";
import { getSiteUserMfaById, mfaPublicStatus } from "@/lib/data/siteUserMfa";
import { getMfaPendingSession } from "@/lib/mfa/pendingSession";

/** Resume MFA step after password (e.g. page reload during enrollment). */
export async function GET() {
  try {
    const pending = await getMfaPendingSession();
    if (!pending) {
      return NextResponse.json({ pending: false });
    }
    const user = await getSiteUserById(pending.userId);
    if (!user) {
      return NextResponse.json({ pending: false });
    }
    const mfa = await getSiteUserMfaById(user.id);
    return NextResponse.json({
      pending: true,
      purpose: pending.purpose,
      mfaSetup: pending.purpose === "enroll",
      next: pending.next,
      email: user.email,
      name: user.name,
      mfa: mfa ? mfaPublicStatus(mfa) : { mfaEnabled: false, backupCodesRemaining: 0, enrolledAt: null },
    });
  } catch {
    return NextResponse.json({ pending: false });
  }
}
