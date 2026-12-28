"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "./PageHeader";
import { Field, inputCls } from "./ui";
import type { Service } from "@/lib/catalogue";

const AUDIENCES: [string, string][] = [["baby", "Baby Care"], ["mom", "Mom Care"], ["baby-and-mom", "Baby & Mom Care"]];
const KINDS: [string, string][] = [["package", "Core care package"], ["service", "Individual service or add-on"], ["expert", "Expert consultation"], ["soon", "Coming soon"]];

export default function ServiceForm({ existing }: { existing?: Service }) {
  const router = useRouter();
  const [f, setF] = useState({
    title: existing?.title ?? "", kind: existing?.kind ?? "service", audiences: existing?.audiences ?? ["baby"], short: existing?.short ?? "",
    duration: existing?.duration ?? "", booking: existing?.booking ?? "", priceAmount: existing?.plans?.length ? "" : String(existing?.priceAmount ?? ""),
    priceUnit: existing?.priceUnit ?? "", priceFrom: !!existing?.priceFrom && !existing?.plans?.length, priceNote: existing?.priceNote ?? "",
    plans: (existing?.plans ?? []).map((p) => ({ label: p.label, amount: String(p.amount) })),
    included: (existing?.included ?? []).join("\n"), excluded: (existing?.excluded ?? []).join("\n"),
    metaTitle: existing?.metaTitle ?? "", metaDescription: existing?.metaDescription ?? "",
  });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const hasPlans = f.plans.length > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch(existing ? `/api/catalogue/services/${existing.slug}` : "/api/catalogue/services", { method: existing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    if (r.ok) { router.push("/catalogue"); router.refresh(); return; }
    setErr((await r.json().catch(() => ({}))).error || "Could not save"); setBusy(false);
  }
  async function del() {
    if (!existing || !confirm(`Delete “${existing.title}”? It disappears from the website after the next publish.`)) return;
    await fetch(`/api/catalogue/services/${existing.slug}`, { method: "DELETE" });
    router.push("/catalogue"); router.refresh();
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PageHeader />
      <main className="max-w-3xl mx-auto px-4 md:px-6 py-6">
        <Link href="/catalogue" className="text-xs font-bold text-gray-500 hover:text-gray-800">← Plans & Services</Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2 mb-6">{existing ? existing.title : "New plan or service"}</h1>
        <form onSubmit={save} className="space-y-5">
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-800">Basics</h2>
            <Field label="Name"><input className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} required /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Type"><select className={inputCls} value={f.kind} onChange={(e) => set("kind", e.target.value)}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <Field label="Care group">
                <div className="flex flex-wrap gap-3 pt-2">{AUDIENCES.map(([v, l]) => (
                  <label key={v} className="flex items-center gap-1.5 text-sm text-gray-700"><input type="checkbox" checked={f.audiences.includes(v)} onChange={(e) => set("audiences", e.target.checked ? [...f.audiences, v] : f.audiences.filter((x) => x !== v))} />{l}</label>
                ))}</div>
              </Field>
            </div>
            <Field label="One-line description"><textarea className={inputCls} rows={2} value={f.short} onChange={(e) => set("short", e.target.value)} required /></Field>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-800">Price and duration</h2>
            {!hasPlans && (
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Price (₹)"><input className={inputCls} inputMode="numeric" value={f.priceAmount} onChange={(e) => set("priceAmount", e.target.value)} placeholder="399" /></Field>
                <Field label="Per" hint="e.g. per session, per hour, per consultation"><input className={inputCls} value={f.priceUnit} onChange={(e) => set("priceUnit", e.target.value)} /></Field>
                <Field label="Duration badge" hint="e.g. 30 min"><input className={inputCls} value={f.duration} onChange={(e) => set("duration", e.target.value)} /></Field>
                <Field label="Booking type" hint="e.g. Per session"><input className={inputCls} value={f.booking} onChange={(e) => set("booking", e.target.value)} /></Field>
                <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2"><input type="checkbox" checked={f.priceFrom} onChange={(e) => set("priceFrom", e.target.checked)} />Show as “From ₹…” (custom quote or variable price)</label>
              </div>
            )}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold text-gray-600 uppercase tracking-wide">Plan options{hasPlans ? "" : " (optional)"}</p>
                <button type="button" onClick={() => set("plans", [...f.plans, { label: "", amount: "" }])} className="text-xs font-bold text-[#2B70E4]">+ Add option</button>
              </div>
              {hasPlans ? (
                <div className="space-y-2">
                  {f.plans.map((p, i) => (
                    <div key={i} className="flex gap-2">
                      <input className={inputCls} placeholder="Name, e.g. 4 hours" value={p.label} onChange={(e) => set("plans", f.plans.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                      <input className={`${inputCls} !w-36`} inputMode="numeric" placeholder="Price ₹" value={p.amount} onChange={(e) => set("plans", f.plans.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
                      <button type="button" onClick={() => set("plans", f.plans.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-500 px-2">✕</button>
                    </div>
                  ))}
                  <Field label="Per" hint="e.g. per visit, per day"><input className={inputCls} value={f.priceUnit} onChange={(e) => set("priceUnit", e.target.value)} /></Field>
                </div>
              ) : <p className="text-xs text-gray-400">Packages with several durations (2 / 4 / 8 hours) list each option with its own price here.</p>}
            </div>
            <Field label="Price note" hint="Shown under the price"><input className={inputCls} value={f.priceNote} onChange={(e) => set("priceNote", e.target.value)} /></Field>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-800">What is included</h2>
            <Field label="Included" hint="One item per line"><textarea className={inputCls} rows={6} value={f.included} onChange={(e) => set("included", e.target.value)} /></Field>
            <Field label="Not included" hint="One item per line"><textarea className={inputCls} rows={3} value={f.excluded} onChange={(e) => set("excluded", e.target.value)} /></Field>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-800">Search (SEO)</h2>
            <Field label="Page title" hint="Optional. Leave empty to build it from the name."><input className={inputCls} value={f.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} /></Field>
            <Field label="Page description" hint="Optional. About 150 characters. Must be different for every plan."><textarea className={inputCls} rows={2} value={f.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} /></Field>
          </section>

          {err && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{err}</p>}
          <div className="flex items-center justify-between pb-10">
            {existing ? <button type="button" onClick={del} className="text-xs font-bold text-red-600 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-50">Delete</button> : <span />}
            <div className="flex gap-2">
              <Link href="/catalogue" className="text-xs font-bold text-gray-600 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-100">Cancel</Link>
              <button disabled={busy} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-5 py-2 rounded-lg disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
