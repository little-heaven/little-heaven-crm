"use client";
import { useState } from "react";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
    if (r.ok) { window.location.href = "/"; return; }
    setError((await r.json().catch(() => ({}))).error || "Login failed");
    setLoading(false);
  }
  const input = "appearance-none block w-full px-3 py-2 border border-gray-300 rounded-[5px] shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#2B70E4] focus:border-[#2B70E4] sm:text-sm";
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <p className="text-[#0F172A] text-lg font-extrabold tracking-[0.2em]">LITTLE HEAVEN</p>
        <h2 className="mt-6 text-3xl font-extrabold text-gray-900">Sign in to your account</h2>
      </div>
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-[5px] sm:px-10">
          <form className="space-y-6" onSubmit={submit}>
            <div>
              <label htmlFor="u" className="block text-sm font-medium text-gray-700">Username</label>
              <div className="mt-1"><input id="u" required value={username} onChange={(e) => setUsername(e.target.value)} className={input} autoComplete="username" /></div>
            </div>
            <div>
              <label htmlFor="p" className="block text-sm font-medium text-gray-700">Password</label>
              <div className="mt-1"><input id="p" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} autoComplete="current-password" /></div>
            </div>
            {error && <div className="text-red-500 text-sm text-center">{error}</div>}
            <button type="submit" disabled={loading} className="w-full flex justify-center py-2 px-4 rounded-[5px] shadow-sm text-sm font-medium text-white bg-[#2B70E4] hover:bg-[#094CBE] disabled:opacity-60">
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
