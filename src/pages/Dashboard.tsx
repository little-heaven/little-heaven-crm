import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, type AdminBooking, type Caregiver, type Service, type NotificationOutboxTelemetry } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

export function Dashboard() {
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [outbox, setOutbox] = useState<NotificationOutboxTelemetry | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Promise.all([api.listBookings(), api.listCaregivers(), api.listServices(), api.notificationOutbox()]).then(([b, c, s, queue]) => { setBookings(b); setCaregivers(c); setServices(s); setOutbox(queue); }).catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load dashboard")); }, []);
  const pending = useMemo(() => bookings.filter(row => !row.caregiver_id && ["confirmed", "held"].includes(row.status)), [bookings]);
  const active = useMemo(() => bookings.filter(row => !["completed", "cancelled"].includes(row.status)), [bookings]);
  const revenue = bookings.filter(row => row.status !== "cancelled").reduce((sum, row) => sum + row.amount_due, 0);
  const stats = [
    { label: "Active bookings", value: active.length, hint: "Current care plans" },
    { label: "Awaiting assignment", value: pending.length, hint: "Needs admin action" },
    { label: "Verified employees", value: caregivers.length, hint: "Ready for care" },
    { label: "Booked value", value: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(revenue), hint: "Non-cancelled bookings" },
    { label: "Delivery retries", value: outbox ? outbox.failed_count : "—", hint: outbox ? `${outbox.due_count} due · ${outbox.dead_lettered_count} dead-lettered` : "Queue unavailable" },
  ];
  return <div className="space-y-8"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Overview</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Good morning</h1><p className="mt-1 text-ink-soft">Live operational status across Little Heaven.</p></div>{error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{stats.map(stat => <div key={stat.label} className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{stat.label}</p><p className="mt-3 font-display text-3xl font-semibold text-ink">{stat.value}</p><p className="mt-1 text-xs text-ink-soft">{stat.hint}</p></div>)}</div>
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]"><section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><div><h2 className="font-display text-xl font-semibold text-ink">Bookings needing attention</h2><p className="text-sm text-ink-soft">Unassigned plans and parent caregiver requests.</p></div><Link to="/bookings" className="text-sm font-semibold text-blue">View all →</Link></div><div className="mt-5 divide-y divide-ink/10">{pending.slice(0,5).map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium text-ink">{row.service_name} · {row.parent_name}</p><p className="text-xs text-ink-soft">{new Date(row.scheduled_start).toLocaleDateString("en-IN", { dateStyle: "medium" })}{row.preferred_caregiver_name ? ` · prefers ${row.preferred_caregiver_name}` : ""}</p></div><StatusBadge label="Assign caregiver" tone="attention"/></div>)}{!pending.length && <p className="py-8 text-center text-sm text-ink-soft">All confirmed bookings are assigned.</p>}</div></section>
      <section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><h2 className="font-display text-xl font-semibold text-ink">Catalogue</h2><p className="text-sm text-ink-soft">Active 30-day care packages.</p><div className="mt-5 space-y-3">{services.map(row => <div key={row.id} className="flex items-center justify-between rounded-xl bg-cream/60 px-4 py-3"><div><p className="font-medium text-ink">{row.name}</p><p className="text-xs text-ink-soft">{row.plan_days} days</p></div><span className="font-semibold text-ink">{new Intl.NumberFormat("en-IN", { style: "currency", currency: row.currency, maximumFractionDigits: 0 }).format(row.base_price)}</span></div>)}</div><Link to="/services" className="mt-5 block text-sm font-semibold text-blue">Manage catalogue →</Link></section></div></div>;
}
