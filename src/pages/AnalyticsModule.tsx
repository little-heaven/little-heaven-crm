import { useEffect, useState } from "react";
import { api, type AnalyticsSummary } from "../api/client";

const money = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function AnalyticsModule() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true); setError("");
    try { setData(await api.analytics()); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load analytics"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Operational insights</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Analytics</h1><p className="mt-1 text-ink-soft">Live booking, assignment and payment KPIs from the backend.</p></div><div className="flex gap-2"><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh</button><button onClick={() => void api.exportAnalytics().catch(reason => setError(reason instanceof Error ? reason.message : "Export failed. Please try again."))} className="rounded-xl bg-blue px-4 py-2 text-sm font-semibold text-white">Export CSV</button></div></div>
    {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {loading ? <p className="rounded-xl2 border border-ink/10 bg-white p-8 text-center text-ink-soft">Loading live metrics…</p> : data && <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Total bookings" value={String(data.total_bookings)} /><Metric label="Completed" value={`${data.completed_bookings} (${data.completion_rate}%)`} /><Metric label="Active assignments" value={String(data.active_assignments)} /><Metric label="Net captured" value={money(data.net_amount)} /></div>
      <section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><h2 className="font-display text-xl font-semibold text-ink">Payment reconciliation</h2><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-6"><Metric label="Captured" value={money(data.captured_amount)} /><Metric label="Refunded" value={money(data.refunded_amount)} /><Metric label="Gateway fee" value={money(data.gateway_fee_amount)} /><Metric label="Gateway tax" value={money(data.gateway_tax_amount)} /><Metric label="Estimated settlement" value={money(data.estimated_settlement_amount)} /><Metric label="Failed refunds" value={String(data.failed_refund_count)} /></div><p className="mt-4 text-xs text-ink-soft">Fee/tax uses Razorpay webhook values when available and the configured merchant estimate before settlement reconciliation.</p></section>
      <section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><h2 className="font-display text-xl font-semibold text-ink">Booking status breakdown</h2><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(data.booking_statuses).map(([status, count]) => <div key={status} className="rounded-xl bg-cream p-4"><p className="text-sm capitalize text-ink-soft">{status.replaceAll("_", " ")}</p><p className="mt-1 font-display text-2xl font-semibold text-ink">{count}</p></div>)}</div><p className="mt-5 text-xs text-ink-soft">Generated {new Date(data.generated_at).toLocaleString("en-IN")}</p></section>
    </>}
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-ink/10 bg-white p-5"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-2xl font-semibold text-ink">{value}</p></div>; }
