"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Step = "password" | "enroll" | "verify" | "backup";

type SetupPayload = {
  secret: string;
  qrDataUrl: string;
  email: string;
  issuer: string;
};

export default function AdminLoginForm({
  nextPath = "/admin",
  resumeMfa = false,
}: {
  nextPath?: string;
  resumeMfa?: boolean;
}) {
  const [step, setStep] = useState<Step>("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<SetupPayload | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dest, setDest] = useState(nextPath);
  const router = useRouter();

  const loadSetup = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login/mfa/setup");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start authenticator setup");
        return;
      }
      setSetup({
        secret: data.secret,
        qrDataUrl: data.qrDataUrl,
        email: data.email,
        issuer: data.issuer,
      });
      setStep("enroll");
    } catch {
      setError("Could not start authenticator setup");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!resumeMfa) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/login/mfa/status");
        const data = await res.json();
        if (cancelled || !data.pending) return;
        if (typeof data.next === "string" && data.next.startsWith("/")) {
          setDest(data.next);
        }
        if (data.mfaSetup) {
          await loadSetup();
        } else {
          setStep("verify");
        }
      } catch {
        /* stay on password */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [resumeMfa, loadSetup]);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, next: nextPath }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password");
        return;
      }
      if (typeof data.next === "string" && data.next.startsWith("/")) {
        setDest(data.next);
      }
      // Games-role accounts skip MFA entirely.
      if (data.mfaRequired === false) {
        const go =
          typeof data.next === "string" && data.next.startsWith("/")
            ? data.next
            : "/games";
        router.push(go);
        router.refresh();
        return;
      }
      if (data.mfaSetup) {
        await loadSetup();
      } else {
        setStep("verify");
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleEnrollConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login/mfa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid code");
        return;
      }
      setBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : []);
      if (typeof data.next === "string" && data.next.startsWith("/")) {
        setDest(data.next);
      }
      setStep("backup");
      setCode("");
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid code");
        return;
      }
      const go =
        typeof data.next === "string" && data.next.startsWith("/")
          ? data.next
          : dest;
      router.push(go);
      router.refresh();
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function finishAfterBackup() {
    router.push(dest.startsWith("/") ? dest : "/admin");
    router.refresh();
  }

  async function copyBackupCodes() {
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy — select and copy the codes manually.");
    }
  }

  if (step === "backup") {
    return (
      <div className="mt-6 space-y-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[var(--color-ink)]">
            Save your backup codes
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Each code works once if you lose your phone. Store them somewhere
            safe — they won’t be shown again.
          </p>
        </div>
        <ul className="neo-inset grid grid-cols-1 gap-2 px-4 py-3 font-mono text-sm sm:grid-cols-2">
          {backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            className="neo-btn w-full sm:w-auto"
            onClick={() => void copyBackupCodes()}
          >
            {copied ? "Copied" : "Copy codes"}
          </button>
          <button
            type="button"
            className="neo-btn-primary w-full sm:flex-1"
            onClick={finishAfterBackup}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (step === "enroll" && setup) {
    return (
      <div className="mt-6 space-y-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[var(--color-ink)]">
            Set up authenticator
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Scan this QR code with Google Authenticator, 1Password, or Authy.
            Required for every sign-in on annsymons.com.
          </p>
        </div>
        <div className="flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qrDataUrl}
            alt="Authenticator QR code"
            className="h-52 w-52 rounded-xl bg-white p-2 shadow-[var(--neo-shadow-out-sm)]"
            width={208}
            height={208}
          />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted)]">
            Or enter this key manually
          </p>
          <p className="neo-inset mt-2 break-all px-3 py-2 font-mono text-sm tracking-wide text-[var(--color-ink)]">
            {setup.secret}
          </p>
        </div>
        <form onSubmit={handleEnrollConfirm} className="space-y-4">
          <div>
            <label
              htmlFor="mfa-enroll-code"
              className="mb-1 block text-sm text-[var(--color-muted)]"
            >
              6-digit code from your app
            </label>
            <input
              id="mfa-enroll-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="neo-input tracking-[0.3em]"
              required
            />
          </div>
          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="neo-btn-primary w-full disabled:opacity-50"
          >
            {loading ? "Verifying…" : "Confirm and continue"}
          </button>
        </form>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <div className="mt-6 space-y-4">
        <div>
          <h2 className="font-heading text-lg font-semibold text-[var(--color-ink)]">
            Authenticator code
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Enter the 6-digit code from your authenticator app, or a unused
            backup code.
          </p>
        </div>
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label
              htmlFor="mfa-verify-code"
              className="mb-1 block text-sm text-[var(--color-muted)]"
            >
              Code
            </label>
            <input
              id="mfa-verify-code"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
              placeholder="000000 or backup code"
              className="neo-input"
              required
            />
          </div>
          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading || !code}
            className="neo-btn-primary w-full disabled:opacity-50"
          >
            {loading ? "Checking…" : "Verify"}
          </button>
          <button
            type="button"
            className="neo-link w-full text-center text-sm"
            onClick={() => {
              setStep("password");
              setCode("");
              setError("");
            }}
          >
            ← Back to email and password
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <form onSubmit={handlePasswordSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="username"
            className="mb-1 block text-sm text-[var(--color-muted)]"
          >
            Email
          </label>
          <input
            id="username"
            type="email"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Email"
            className="neo-input"
            autoComplete="username"
            required
          />
        </div>
        <div>
          <label
            htmlFor="password"
            className="mb-1 block text-sm text-[var(--color-muted)]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="neo-input"
            autoComplete="current-password"
            required
          />
        </div>
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={loading}
          className="neo-btn-primary w-full disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Continue"}
        </button>
      </form>

      <Link
        href="/request-access"
        className="neo-btn mt-3 flex w-full items-center justify-center !min-h-11"
      >
        Create account
      </Link>
    </div>
  );
}
