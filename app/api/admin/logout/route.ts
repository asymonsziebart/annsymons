import { NextResponse } from "next/server";
import { clearAdminSession } from "@/lib/auth";
import { clearSiteUserSession } from "@/lib/siteUserAuth";
import { clearTasksSession } from "@/lib/tasksAuth";
import { clearMfaPendingSession } from "@/lib/mfa/pendingSession";

export async function POST() {
  await clearAdminSession();
  await clearTasksSession();
  await clearSiteUserSession();
  await clearMfaPendingSession();
  return NextResponse.json({ ok: true });
}
