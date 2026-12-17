import Link from "next/link";
import { redirect } from "next/navigation";
import { getSiteUserSession } from "@/lib/siteUserAuth";
import { getSiteUserMfaById, mfaPublicStatus } from "@/lib/data/siteUserMfa";
import SecurityMfaClient from "./SecurityMfaClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Security | Admin",
  robots: "noindex, nofollow",
};

export default async function SecurityPage() {
  const session = await getSiteUserSession();
  if (!session) {
    redirect("/admin/login?next=/admin/security");
  }

  const mfa = await getSiteUserMfaById(session.id);
  const status = mfa
    ? mfaPublicStatus(mfa)
    : { mfaEnabled: false, backupCodesRemaining: 0, enrolledAt: null };

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10 sm:px-8 sm:py-12">
      <Link href="/admin" className="neo-link inline-flex min-h-11 items-center text-sm">
        ← Back to Admin
      </Link>

      <header className="mt-4">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-accent)]">
          Your account
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
          Security
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Authenticator app MFA is required for every sign-in. Regenerate backup
          codes or reset your authenticator if you get a new phone.
        </p>
      </header>

      <div className="mt-8">
        <SecurityMfaClient
          email={session.email}
          initialStatus={status}
        />
      </div>
    </main>
  );
}
