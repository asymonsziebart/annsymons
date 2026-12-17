import { redirect } from "next/navigation";

export const metadata = {
  title: "Sign in | Tasks",
  robots: "noindex, nofollow",
};

/** Legacy password page — send everyone through email + MFA login. */
export default function TasksLoginPage() {
  redirect("/admin/login?next=/tasks");
}
