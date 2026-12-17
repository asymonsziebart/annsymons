import { NextResponse } from "next/server";

/**
 * Legacy password-only tasks login is retired.
 * Use /admin/login (email + password + MFA) with next=/tasks.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Password-only tasks login is disabled. Sign in with your email at /admin/login.",
      next: "/admin/login?next=/tasks",
    },
    { status: 410 }
  );
}
