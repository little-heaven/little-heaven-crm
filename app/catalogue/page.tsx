"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import type { Service } from "@/lib/catalogue";

const GROUPS: [Service["kind"], string][] = [["package", "Core care packages"], ["service", "Individual services & add-ons"], ["expert", "Expert consultations"], ["soon", "Coming soon"]];

export default function CataloguePage() {
  const [items, setItems] = useState<Service[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => { fetch("/api/catalogue").then((r) => r.json()).then((d) => setItems(d.services)); }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <PageHeader action={<Link href="/catalogue/new" className="text-[11px] font-bold text-white uppercase tracking-wider bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-[5px]">+ New plan or service</Link>} />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div><h1 className="text-2xl font-bold text-gray-900">Plans & Services</h1><p className="text-sm text-gray-500 mt-0.5">Edit names, prices and what is included. Changes reach the website within a minute.</p></div>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plans and services…" className="w-full md:w-80 border border-gray-200 rounded-lg px-3 py-2 text-sm mb-5 bg-white" />
        {GROUPS.map(([kind, label]) => {
          const list = items.filter((s) => s.kind === kind && s.title.toLowerCase().includes(q.toLowerCase()));
          if (!list.length) return null;
          return (
            <section key={kind} className="mb-6">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{label} <span className="font-normal text-gray-400">({list.length})</span></h2>
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100">
                {list.map((s) => (
                  <Link key={s.slug} href={`/catalogue/${s.slug}`} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50">
                    <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-gray-900 truncate">{s.title}</p><p className="text-xs text-gray-400 truncate">{s.audiences.join(", ")}{s.plans ? ` · ${s.plans.map((p) => p.label).join(" / ")}` : s.duration ? ` · ${s.duration}` : ""}</p></div>
                    <p className="text-sm font-bold text-gray-800 whitespace-nowrap">{s.price}{s.priceUnit ? <span className="font-normal text-gray-400 text-xs"> {s.priceUnit}</span> : null}</p>
                    <span className="text-gray-300">›</span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
