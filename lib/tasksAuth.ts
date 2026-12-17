import { cookies } from "next/headers";
import { canUseAdminApi } from "@/lib/auth";

const COOKIE_NAME = "tasks_session";

/**
 * Legacy tasks password cookie — no longer grants access.
 * Kept so logout can clear stale cookies after deploy.
 */
export async function setTasksSession(_plainPassword?: string): Promise<void> {
  void _plainPassword;
  // No-op: MFA-less tasks_session must not be issued.
}

export async function clearTasksSession(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE_NAME);
}

/** Tasks UI/API: MFA-backed site user with /tasks grant (or owner). */
export async function isTasksAuth(): Promise<boolean> {
  return canUseAdminApi("/tasks");
}

export function getTasksCookieName(): string {
  return COOKIE_NAME;
}

/** @deprecated */
export function getTasksTokenForMiddleware(): string {
  return "";
}
