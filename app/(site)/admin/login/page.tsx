import AdminLoginForm from "./AdminLoginForm";

export const metadata = {
  title: "Admin Login | Ann Symons",
  robots: "noindex, nofollow",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mfa?: string }>;
}) {
  const sp = await searchParams;
  const nextPath =
    typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/admin";
  const resumeMfa = sp.mfa === "1";
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-10">
      <div className="neo w-full max-w-md p-6 sm:p-8">
        <h1 className="font-heading text-xl font-semibold text-[var(--color-ink)]">
          Sign in
        </h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Email and password, then an authenticator app code. First visit after
          this update walks you through a one-time setup with backup codes.
        </p>
        <AdminLoginForm nextPath={nextPath} resumeMfa={resumeMfa} />
      </div>
    </div>
  );
}
