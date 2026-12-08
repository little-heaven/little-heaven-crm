import { useEffect, useMemo, useRef, useState } from "react";
import { api, type SubscriptionMapItem } from "../api/client";
import { loadMaps } from "../mapsLoader";

export function Subscriptions() {
  const [bookings, setBookings] = useState<SubscriptionMapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      setBookings(await api.subscriptionMap());
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load subscriptions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const subscriptions = useMemo(() => bookings.filter(booking =>
    `${booking.parent_name} ${booking.baby_name ?? ""} ${booking.service_name}`
      .toLowerCase().includes(query.toLowerCase())
  ), [bookings, query]);

  const active = subscriptions.filter(item => {
    const now = new Date();
    return new Date(item.scheduled_start) <= now && new Date(item.scheduled_end) >= now && !["completed", "cancelled"].includes(item.status);
  }).length;
  const upcoming = subscriptions.filter(item => new Date(item.scheduled_start) > new Date()).length;
  const [selected, setSelected] = useState<SubscriptionMapItem | null>(null);

  return <div className="space-y-6">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Plans</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Subscriptions</h1>
      <p className="mt-1 text-ink-soft">Care plans and their booked service dates.</p>
    </header>

    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

    <div className="grid gap-4 sm:grid-cols-3">
      <Metric label="Total plans" value={String(subscriptions.length)} />
      <Metric label="Active" value={String(active)} />
      <Metric label="Upcoming" value={String(upcoming)} />
    </div>

    <SubscriptionMap items={subscriptions} onSelect={setSelected} />

    {selected && <BabyCard item={selected} onClose={() => setSelected(null)} />}

    <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap justify-between gap-3">
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search parent, baby or plan" className="w-full max-w-sm rounded-xl border border-ink/15 px-4 py-3 text-sm" />
        <button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh plans</button>
      </div>
      <div className="mt-5 overflow-x-auto">
        {loading ? <p className="p-8 text-center text-ink-soft">Loading subscriptions…</p> :
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft"><tr>
              <th className="py-3">Family</th><th>Plan</th><th>Period</th><th>Status</th><th colSpan={2}>Service address</th>
            </tr></thead>
            <tbody className="divide-y divide-ink/10">{subscriptions.map(item => <tr key={item.booking_id}>
              <td className="py-4"><button onClick={() => setSelected(item)} className="text-left"><p className="font-semibold text-blue">{item.parent_name}</p><p className="text-xs text-ink-soft">{item.baby_name}</p></button></td>
              <td className="font-semibold text-ink">{item.service_name}</td>
              <td><p>{new Date(item.scheduled_start).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p><p className="text-xs text-ink-soft">to {new Date(item.scheduled_end).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p></td>
              <td><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold capitalize text-blue">{item.status.replaceAll("_", " ")}</span></td>
              <td colSpan={2}>{formatAddress(item)}</td>
            </tr>)}</tbody>
          </table>}
        {!loading && !subscriptions.length && !error && <p className="p-8 text-center text-ink-soft">No care-plan bookings found.</p>}
      </div>
    </section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>;
}

function formatAddress(item: SubscriptionMapItem) {
  if (!item.address) return <span className="text-amber-700">Parent address required</span>;
  return [item.address.line1, item.address.line2, item.address.city, item.address.region, item.address.postal_code].filter(Boolean).join(", ");
}

function SubscriptionMap({ items, onSelect }: { items: SubscriptionMapItem[]; onSelect: (item: SubscriptionMapItem) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState("");
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  useEffect(() => {
    if (!key || !container.current) return;
    let cancelled = false;
    const load = async () => {
      try {
        await loadMaps(key);
        if (cancelled || !container.current) return;
        const google = (window as any).google;
        const map = new google.maps.Map(container.current, { center: { lat: 12.9716, lng: 77.5946 }, zoom: 10, mapTypeControl: false, streetViewControl: false });
        const bounds = new google.maps.LatLngBounds();
        const geocoder = new google.maps.Geocoder();
        for (const item of items.filter(value => value.address)) {
          let position = item.address?.latitude != null && item.address?.longitude != null
            ? { lat: item.address.latitude, lng: item.address.longitude }
            : null;
          if (!position) {
            const result = await geocoder.geocode({ address: String(formatAddressText(item)) });
            position = result.results[0]?.geometry.location?.toJSON() ?? null;
          }
          if (!position) continue;
          const marker = new google.maps.Marker({ map, position, title: item.baby_name });
          const info = new google.maps.InfoWindow({ content: `<div style="font-weight:700;padding:4px 6px">${escapeHtml(item.baby_name)}</div>` });
          marker.addListener("mouseover", () => info.open({ map, anchor: marker }));
          marker.addListener("mouseout", () => info.close());
          marker.addListener("click", () => onSelect(item));
          bounds.extend(position);
        }
        if (!bounds.isEmpty()) map.fitBounds(bounds, 60);
      } catch (reason) {
        if (!cancelled) setMapError(reason instanceof Error ? reason.message : "Unable to load Google Maps");
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [items, key, onSelect]);

  return <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft">
    <div className="mb-4"><h2 className="font-display text-xl font-semibold text-ink">Family service map</h2><p className="text-sm text-ink-soft">Markers represent saved service addresses, not the parent’s live device location.</p></div>
    {!key ? <div className="rounded-xl bg-amber-50 p-5 text-sm text-amber-800">Map view is unavailable. Subscription addresses and details are listed below.</div> : mapError ? <div className="rounded-xl bg-red-50 p-5 text-sm text-red-700">{mapError}</div> : <div ref={container} className="h-[430px] w-full rounded-xl bg-blue-soft" />}
  </section>;
}

function formatAddressText(item: SubscriptionMapItem) {
  if (!item.address) return "";
  return [item.address.line1, item.address.line2, item.address.city, item.address.region, item.address.postal_code, "India"].filter(Boolean).join(", ");
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character] ?? character));
}

function BabyCard({ item, onClose }: { item: SubscriptionMapItem; onClose: () => void }) {
  const age = item.baby_date_of_birth ? ageLabel(item.baby_date_of_birth) : "Age not available";
  return <section className="rounded-xl2 border border-blue/20 bg-white p-6 shadow-soft">
    <div className="flex justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-blue">Baby profile</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink">{item.baby_name}</h2><p className="text-sm text-ink-soft">{age} · Parent: {item.parent_name}</p></div><button onClick={onClose} className="text-xl text-ink-soft">×</button></div>
    <div className="mt-5 grid gap-4 md:grid-cols-2"><Info label="Current service" value={`${item.service_name} · ${item.status.replaceAll("_", " ")}`} /><Info label="Plan starts" value={new Date(item.scheduled_start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} /><div className="md:col-span-2"><Info label="Service address" value={formatAddressText(item) || "Address not provided"} /></div></div>
    <div className="mt-6 grid gap-5 md:grid-cols-2"><History title="Service reports" empty="No service reports submitted yet." rows={item.reports.map(report => ({ title: report.summary, meta: new Date(report.created_at).toLocaleDateString("en-IN") }))} /><History title="Completed services" empty="No completed services yet." rows={item.completed_services.map(service => ({ title: service.service_name, meta: new Date(service.completed_at).toLocaleDateString("en-IN", { dateStyle: "medium" }) }))} /></div>
  </section>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-cream p-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{label}</p><p className="mt-1 font-semibold capitalize text-ink">{value}</p></div>; }
function History({ title, rows, empty }: { title: string; rows: { title: string; meta: string }[]; empty: string }) { return <div><h3 className="font-semibold text-ink">{title}</h3><div className="mt-3 space-y-2">{rows.length ? rows.map((row, index) => <div key={`${row.title}-${index}`} className="rounded-xl border border-ink/10 p-3"><p className="text-sm font-medium text-ink">{row.title}</p><p className="mt-1 text-xs text-ink-soft">{row.meta}</p></div>) : <p className="rounded-xl bg-cream p-4 text-sm text-ink-soft">{empty}</p>}</div></div>; }
function ageLabel(dateOfBirth: string) { const birth = new Date(dateOfBirth); const now = new Date(); let months = (now.getFullYear() - birth.getFullYear()) * 12 + now.getMonth() - birth.getMonth(); if (now.getDate() < birth.getDate()) months -= 1; return months < 24 ? `${Math.max(months, 0)} months` : `${Math.floor(months / 12)} years, ${months % 12} months`; }
