import { Link, Navigate, Outlet, Route, Routes, useParams } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Dashboard } from "./views/Dashboard";
import { Families } from "./views/Families";
import { Babies } from "./views/Babies";
import { Bookings } from "./views/Bookings";
import { WellbeingQueue } from "./views/WellbeingQueue";
import { WellbeingInsights } from "./views/WellbeingInsights";
import { Employees } from "./views/Employees";
import { Services } from "./views/Services";
import { Scheduling, UnassignedSchedule } from "./views/Scheduling";
import { CaregiverProfileWithLeave } from "./views/CaregiverProfileWithLeave";
import { OperationalModule } from "./views/OperationalModule";
import { Subscriptions } from "./views/Subscriptions";
import { AccountDeletionRequests } from "./views/AccountDeletionRequests";
import { HomeCameras } from "./views/HomeCameras";
import { useCallback, useEffect, useRef, useState } from "react";
import { AUTH_CHANGED_EVENT, developmentLogin, getAdminSession, hasAuthToken, logoutAdmin, type AdminSession } from "./api/client";
import { ProductionLogin as SecureProductionLogin } from "./components/ProductionLogin";

function DevelopmentLogin({ onLogin }: { onLogin: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = async () => {
    setBusy(true); setError(null);
    try { await developmentLogin("+919000000900"); onLogin(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Login failed"); }
    finally { setBusy(false); }
  };
  return <main className="flex min-h-screen items-center justify-center bg-cream p-6"><section className="w-full max-w-md rounded-3xl border border-ink/10 bg-white p-9 shadow-soft"><p className="text-sm font-semibold uppercase tracking-[.22em] text-rose">Little Heaven</p><h1 className="mt-3 font-display text-3xl font-semibold text-ink">Admin portal</h1><p className="mt-3 text-ink-soft">Local development access for testing bookings and caregiver approvals.</p>{error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button onClick={() => void login()} disabled={busy} className="mt-7 w-full rounded-xl bg-blue px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Signing in…" : "Enter development portal"}</button><p className="mt-4 text-xs text-ink-soft">Development environment only · +91 90000 00900</p></section></main>;
}

function AccessDenied() {
  return <section className="rounded-2xl border border-ink/10 bg-white p-8"><h1 className="font-display text-2xl font-semibold">Access restricted</h1><p className="mt-3 text-ink-soft">Your account does not have access to this section.</p><Link to="/operations/payments" className="mt-5 inline-block text-blue">Go to payments</Link></section>;
}
function FinanceModule() {
  const { moduleId } = useParams();
  return moduleId === "payments" || moduleId === "analytics" ? <OperationalModule /> : <AccessDenied />;
}
function OperationsOnly({ finance }: { finance: boolean }) { return finance ? <AccessDenied /> : <Outlet />; }

export default function App() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checking, setChecking] = useState(hasAuthToken());
  const [accessError, setAccessError] = useState("");
  const [notice, setNotice] = useState("");
  const validation = useRef(0);
  const loadSession = useCallback(async () => {
    const started = ++validation.current;
    if (!hasAuthToken()) { setChecking(false); return; }
    setChecking(true); setAccessError("");
    try {
      const identity = await getAdminSession();
      if (!["operations", "system_admin", "finance"].includes(identity.role)) throw new Error("This account cannot access the admin portal.");
      if (started === validation.current) setSession(identity);
    } catch (reason) {
      if (started === validation.current && hasAuthToken()) setAccessError(reason instanceof Error ? reason.message : "Unable to verify your session.");
    } finally { if (started === validation.current) setChecking(false); }
  }, []);
  useEffect(() => {
    const clear = () => { validation.current += 1; setSession(null); setAccessError(""); setChecking(false); };
    window.addEventListener(AUTH_CHANGED_EVENT, clear);
    void loadSession();
    return () => { window.removeEventListener(AUTH_CHANGED_EVENT, clear); validation.current += 1; };
  }, [loadSession]);
  const signOut = async () => {
    setNotice("");
    try { await logoutAdmin(); }
    catch { setNotice("You are signed out on this browser. The server could not confirm session revocation. Close this browser on a shared device."); }
  };
  if (checking) return <main className="flex min-h-screen items-center justify-center bg-cream" role="status">Verifying your admin session?</main>;
  if (accessError) return <main className="flex min-h-screen items-center justify-center bg-cream p-6"><section className="rounded-2xl bg-white p-8"><p role="alert">{accessError}</p><div className="mt-5 flex gap-4"><button onClick={() => void loadSession()} className="text-blue">Retry</button><button onClick={() => void signOut()} className="text-blue">Sign out</button></div></section></main>;
  if (!session) return <>{notice && <p role="status" className="bg-amber-50 p-4 text-center text-sm text-amber-900">{notice}</p>}{process.env.NODE_ENV !== "development" ? <SecureProductionLogin onLogin={() => void loadSession()} /> : <DevelopmentLogin onLogin={() => void loadSession()} />}</>;
  const finance = session.role === "finance";
  return <Routes>
    <Route element={<Layout session={session} onLogout={() => void signOut()} />}>
      <Route index element={finance ? <Navigate to="/operations/payments" replace /> : <Dashboard />} />
      <Route element={<OperationsOnly finance={finance} />}>
        <Route path="/families" element={<Families />} />
        <Route path="/babies" element={<Babies />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/services" element={<Services />} />
        <Route path="/scheduling" element={<Scheduling />} />
        <Route path="/scheduling/caregivers/:caregiverId" element={<CaregiverProfileWithLeave />} />
        <Route path="/scheduling/unassigned/:bookingId" element={<UnassignedSchedule />} />
        <Route path="/operations/subscriptions" element={<Subscriptions />} />
        <Route path="/operations/account-deletion" element={<AccountDeletionRequests />} />
        <Route path="/operations/home-cameras" element={<HomeCameras />} />
        <Route path="/wellbeing" element={<WellbeingQueue />} />
        <Route path="/wellbeing/insights" element={<WellbeingInsights />} />
      </Route>
      <Route path="/operations/:moduleId" element={finance ? <FinanceModule /> : <OperationalModule />} />
      <Route path="*" element={<section className="rounded-2xl bg-white p-8"><h1 className="font-display text-2xl">Page not found</h1><Link to="/" className="mt-4 inline-block text-blue">Back to workspace</Link></section>} />
    </Route>
  </Routes>;
}
