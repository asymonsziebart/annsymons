"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Status = {
  mfaEnabled: boolean;
  backupCodesRemaining: number;
  enrolledAt: string | null;
};

export default function SecurityMfaClient({
  email,
  initialStatus,
}: {
  email: string;
  initialStatus: Status;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function run(action: "regenerate-backup" | "reset") {
    setError("");
    setMessage("");
    setBackupCodes(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/account/mfa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            password: password || undefined,
            code: code || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Request failed");
          return;
        }
        if (action === "regenerate-backup") {
          setBackupCodes(data.backupCodes ?? []);
          setStatus((s) => ({
            ...s,
            backupCodesRemaining: Array.isArray(data.backupCodes)
              ? data.backupCodes.length
              : s.backupCodesRemaining,
          }));
          setMessage("New backup codes generated. Save them now.");
          setPassword("");
          setCode("");
          return;
        }
        if (action === "reset") {
          setMessage("Authenticator cleared. You’ll set up a new one next.");
          router.push(
            typeof data.next === "string" ? data.next : "/admin/login?mfa=1&next=/admin/security"
          );
          router.refresh();
        }
      } catch {
        setError("Something went wrong");
      }
    });
  }

  return (
    <div className="neo space-y-6 p-5 sm:p-6">
      <div>
        <p className="text-sm text-[var(--color-muted)]">{email}</p>
        <p className="mt-2 text-base text-[var(--color-ink)]">
          {status.mfaEnabled ? (
            <>
              Authenticator is <span className="font-semibold text-[var(--color-teal)]">on</span>
              {status.enrolledAt ? (
                <span className="text-[var(--color-muted)]">
                  {" "}
                  · enrolled {status.enrolledAt.slice(0, 10)}
                </span>
              ) : null}
            </>
          ) : (
            <>
              Authenticator is <span className="font-semibold text-red-600">off</span> — sign out
              and back in to enroll.
            </>
          )}
        </p>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Backup codes left: {status.backupCodesRemaining}
        </p>
      </div>

      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted)]">
          Confirm it’s you
        </p>
        <label className="block text-sm">
          <span className="text-[var(--color-muted)]">Password</span>
          <input
            type="password"
            className="neo-input mt-1"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Account password"
          />
        </label>
        <label className="block text-sm">
          <span className="text-[var(--color-muted)]">Or current MFA / backup code</span>
          <input
            className="neo-input mt-1"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            placeholder="6-digit or backup code"
          />
        </label>
      </div>

      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-[var(--color-teal)]" role="status">
          {message}
        </p>
      ) : null}

      {backupCodes ? (
        <ul className="neo-inset grid grid-cols-1 gap-2 px-4 py-3 font-mono text-sm sm:grid-cols-2">
          {backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          className="neo-btn-primary !min-h-11 disabled:opacity-50"
          disabled={pending || (!password && !code)}
          onClick={() => run("regenerate-backup")}
        >
          Regenerate backup codes
        </button>
        <button
          type="button"
          className="neo-btn !min-h-11 disabled:opacity-50"
          disabled={pending || (!password && !code)}
          onClick={() => {
            if (
              window.confirm(
                "Reset authenticator? You’ll need to scan a new QR code before signing in again."
              )
            ) {
              run("reset");
            }
          }}
        >
          Reset authenticator
        </button>
      </div>
    </div>
  );
}
