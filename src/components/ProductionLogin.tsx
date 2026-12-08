import { useState, type FormEvent } from "react";
import { adminLogin } from "../api/client";

export function ProductionLogin({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try { await adminLogin(email.trim(), password, mfaCode); onLogin(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Sign-in failed. Please try again."); }
    finally { setBusy(false); }
  };
  const inputClass = "mt-2 w-full rounded-xl border border-ink/15 p-3 font-normal";
  return <main className="flex min-h-screen items-center justify-center bg-cream p-6">
    <section className="w-full max-w-md rounded-3xl border border-ink/10 bg-white p-9 shadow-soft">
      <p className="text-sm font-semibold uppercase tracking-[.22em] text-rose">Little Heaven</p>
      <h1 className="mt-3 font-display text-3xl font-semibold text-ink">Admin portal</h1>
      <p className="mt-3 text-ink-soft">Sign in with your operations account.</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <form onSubmit={event => void login(event)}><fieldset disabled={busy}>
        <label className="mt-6 block text-sm font-semibold text-ink">Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} className={inputClass} autoComplete="username" /></label>
        <label className="mt-4 block text-sm font-semibold text-ink">Password<input type="password" required value={password} onChange={event => setPassword(event.target.value)} className={inputClass} autoComplete="current-password" /></label>
        <label className="mt-4 block text-sm font-semibold text-ink">Authenticator code<input aria-describedby="admin-mfa-help" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, ""))} className={inputClass} autoComplete="one-time-code" /></label>
        <p id="admin-mfa-help" className="mt-2 text-xs text-ink-soft">Enter the six-digit code from your authenticator app.</p>
        <button type="submit" disabled={busy || !email || !password || mfaCode.length !== 6} className="mt-7 w-full rounded-xl bg-blue px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Signing in..." : "Sign in"}</button>
      </fieldset></form>
    </section>
  </main>;
}
