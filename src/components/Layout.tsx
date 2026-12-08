import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { type AdminSession } from "../api/client";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

export function Layout({ session, onLogout }: { session: AdminSession; onLogout: () => void }) {
  const location = useLocation();
  return (
    <div className="flex min-h-screen bg-cream">
      <Sidebar financeOnly={session.role === "finance"} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink/10 bg-white/95 px-8 backdrop-blur">
          <div><p className="text-sm text-ink-soft">Care operations workspace</p>
            <p className="text-xs font-semibold capitalize text-blue">{session.environment} · {session.payment_mode === "test" ? "Test payments" : session.payment_mode === "live" ? "Live payments" : "Payments unavailable"}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-ink">{session.display_name}</p>
              <p className="text-xs capitalize text-ink-soft">{session.role.replaceAll("_", " ")}</p>
            </div>
            <button onClick={onLogout} className="rounded-xl border border-ink/15 px-3 py-2 text-sm font-semibold text-ink">Sign out</button>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-soft font-display text-sm font-medium text-blue"
              aria-hidden="true"
            >
              LH
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-8 py-8">
          <RouteErrorBoundary key={location.pathname}><Outlet /></RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
