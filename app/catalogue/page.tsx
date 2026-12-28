"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import type { Service } from "@/lib/catalogue";

const KINDS: [Service["kind"], string, string][] = [
  ["package", "Care packages", "Complete bundles with a set duration"],
  ["service", "Services & add-ons", "Booked on their own or added to a package"],
  ["expert", "Expert consultations", "Doctors and specialists"],
  ["soon", "Coming soon", "Not open for booking yet"],
];
const GROUPS: [string, string][] = [["all", "All"], ["baby", "Baby Care"], ["mom", "Mom Care"], ["baby-and-mom", "Baby & Mom Care"]];
const GROUP_LABEL: Record<string, string> = { baby: "Baby", mom: "Mom", "baby-and-mom": "Baby & Mom" };

import { readiness } from "@/lib/readiness";

function Card({ s, onToggle }: { s: Service; onToggle: (s: Service) => void }) {
  const off = s.enabled === false;
  const r = readiness(s as never);
  return (
    <div className={`relative group bg-white rounded-xl border shadow-sm hover:shadow-md transition flex flex-col ${off ? "border-dashed border-gray-300 bg-gray-50" : "border-gray-200 hover:border-blue-300"}`}>
    <Link href={`/catalogue/${s.slug}`} className={`p-4 pb-3 flex flex-col gap-3 flex-1 ${off ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-bold text-gray-900 leading-snug">{s.title}</h3>
        <span className="text-[10px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 whitespace-nowrap">EDIT ›</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {s.audiences.map((a) => <span key={a} className="text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{GROUP_LABEL[a] || a}</span>)}
        {s.duration && !s.plans?.length && <span className="text-[10px] font-bold bg-blue-50 text-blue-700 rounded px-1.5 py-0.5">{s.duration}</span>}
      </div>
      {s.plans?.length ? (
        <ul className="space-y-1">
          {s.plans.map((p) => (
            <li key={p.label} className="flex items-center justify-between text-xs bg-gray-50 rounded-lg px-2.5 py-1.5">
              <span className="text-gray-600">{p.label}</span><b className="text-gray-900">{p.price}</b>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto flex items-end justify-between pt-1">
        <div>
          <p className={`text-lg font-bold ${s.priceAmount ? "text-gray-900" : "text-gray-400"}`}>{s.price || "No price yet"}</p>
          {s.priceUnit && <p className="text-xs text-gray-400 -mt-0.5">{s.priceUnit}</p>}
        </div>
        <p className="text-[11px] text-gray-400">{s.included.length} included</p>
      </div>
    </Link>
    <div className="border-t border-gray-100 px-4 py-2 flex items-center justify-between">
      <span className={`text-[11px] font-semibold ${off ? "text-gray-400" : "text-green-700"}`}>{off ? (r.ready ? "Disabled · hidden on website" : `Not ready · ${r.missing.length} to fix`) : "Enabled · live on website"}</span>
      <button onClick={() => onToggle(s)} title={off && !r.ready ? `Missing: ${r.missing.map((m) => m.label).join(", ")}` : undefined} className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${off && !r.ready ? "border-amber-300 text-amber-700 hover:bg-amber-50" : off ? "border-blue-300 text-blue-700 hover:bg-blue-50" : "border-gray-300 text-gray-600 hover:bg-gray-100"}`}>{off ? (r.ready ? "Enable" : "Complete details") : "Disable"}</button>
    </div>
    </div>
  );
}

export default function CataloguePage() {
  const router = useRouter();
  const [items, setItems] = useState<Service[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");

  const load = () => {
    setItems(null); setError("");
    fetch("/api/catalogue").then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not load plans");
      setItems(d.services);
    }).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const toggle = async (s: Service) => {
    const enabled = s.enabled === false;
    if (enabled) {
      const r = readiness(s as never);
      if (!r.ready) { setError(`“${s.title}” cannot go live yet. Add: ${r.missing.map((m) => m.label).join(", ")}.`); router.push(`/catalogue/${s.slug}`); return; }
    }
    setItems((cur) => (cur || []).map((x) => (x.slug === s.slug ? { ...x, enabled } : x)));
    const r = await fetch(`/api/catalogue/services/${s.slug}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }) });
    if (!r.ok) { setError((await r.json().catch(() => ({}))).error || "Could not change that plan. Try again."); load(); }
  };

  const shown = useMemo(() => (items || []).filter((s) => (group === "all" || s.audiences.includes(group)) && s.title.toLowerCase().includes(q.toLowerCase())), [items, group, q]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <PageHeader />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-6 py-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold text-gray-900">Plans & Services</h1>
            <p className="text-sm text-gray-500 mt-0.5">Everything customers can book. Click a card to change its name, price or what is included. Changes appear on the website within a minute.</p>
          </div>
          <Link href="/catalogue/new" className="text-xs font-bold text-white uppercase tracking-wider bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 py-2.5 rounded-lg whitespace-nowrap">+ New plan or service</Link>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 mb-5">
            <p className="font-bold text-red-800 text-sm">Plans could not be loaded</p>
            <p className="text-sm text-red-700 mt-1">{error}</p>
            <button onClick={load} className="mt-3 text-xs font-bold text-red-700 border border-red-300 px-3 py-1.5 rounded-lg hover:bg-red-100">↻ Try again</button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3 mb-6 flex flex-wrap items-center gap-3">
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
            {GROUPS.map(([v, l]) => <button key={v} onClick={() => setGroup(v)} className={`text-xs font-semibold px-3 py-1.5 rounded-md ${group === v ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>{l}</button>)}
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name…" className="flex-1 min-w-[180px] border border-gray-200 rounded-lg px-3 py-2 text-sm" />
          {items && <p className="text-xs text-gray-400">{shown.length} of {items.length} · {items.filter((x) => x.enabled === false).length} disabled</p>}
        </div>

        {!items && !error && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 animate-pulse"><div className="h-4 w-2/3 bg-gray-200 rounded" /><div className="h-3 w-1/3 bg-gray-100 rounded" /><div className="h-6 w-1/2 bg-gray-200 rounded mt-6" /></div>)}
          </div>
        )}

        {items && KINDS.map(([kind, label, hint]) => {
          const list = shown.filter((s) => s.kind === kind);
          if (!list.length) return null;
          return (
            <section key={kind} className="mb-8">
              <div className="flex items-baseline gap-2 mb-3">
                <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wide">{label}</h2>
                <span className="text-xs text-gray-400">{list.length} · {hint}</span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{list.map((s) => <Card key={s.slug} s={s} onToggle={toggle} />)}</div>
            </section>
          );
        })}

        {items && shown.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-14 text-center">
            <p className="text-4xl mb-3">🔍</p><p className="font-semibold text-gray-700">Nothing matches</p>
            <p className="text-sm text-gray-400 mt-1">Try another care group or clear the search.</p>
          </div>
        )}
      </main>
    </div>
  );
}
