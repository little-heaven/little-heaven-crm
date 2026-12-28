"use client";
import { useState } from "react";
import CustomFieldInputs, { ManageFields, useFieldDefs } from "./CustomFields";
import type { FieldValues } from "@/lib/fieldTypes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "./PageHeader";
import { inputCls } from "./ui";
import type { Service } from "@/lib/catalogue";
import { readiness } from "@/lib/readiness";

const AUDIENCES: [string, string][] = [["baby", "Baby Care"], ["mom", "Mom Care"], ["baby-and-mom", "Baby & Mom Care"]];
const KINDS: [string, string][] = [["package", "Care package"], ["service", "Service / add-on"], ["expert", "Expert"], ["soon", "Coming soon"]];
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function Card({ title, hint, children, className = "" }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}>
      <div className="px-5 pt-4 pb-3 border-b border-gray-100">
        <h2 className="text-sm font-bold text-gray-900">{title}</h2>
        {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
      </div>
      <div className="p-5 space-y-4">{children}</div>
    </section>
  );
}
const Label = ({ children }: { children: React.ReactNode }) => <span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">{children}</span>;

export default function ServiceForm({ existing }: { existing?: Service }) {
  const router = useRouter();
  const [f, setF] = useState({
    title: existing?.title ?? "", kind: existing?.kind ?? "service", audiences: existing?.audiences ?? ["baby"], short: existing?.short ?? "",
    duration: existing?.duration ?? "", booking: existing?.booking ?? "", priceAmount: existing?.plans?.length ? "" : String(existing?.priceAmount ?? ""),
    priceUnit: existing?.priceUnit ?? "", priceFrom: !!existing?.priceFrom && !existing?.plans?.length, priceNote: existing?.priceNote ?? "",
    plans: (existing?.plans ?? []).map((p) => ({ label: p.label, amount: String(p.amount) })),
    included: (existing?.included ?? []).join("\n"), excluded: (existing?.excluded ?? []).join("\n"),
    metaTitle: existing?.metaTitle ?? "", metaDescription: existing?.metaDescription ?? "",
    about: (existing?.about as string) ?? "", how: ((existing?.how as string[]) ?? []).join("\n"), safetyNote: (existing?.safetyNote as string) ?? "",
    faqs: ((existing?.faqs as { q?: string; a?: string }[] | string[][]) ?? []).map((x) => (Array.isArray(x) ? `${x[0]} | ${x[1]}` : `${x.q} | ${x.a}`)).join("\n"),
  });
  const defs = useFieldDefs("plan");
  const [custom, setCustom] = useState<FieldValues>((existing?.custom as FieldValues) || {});
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const hasPlans = f.plans.length > 0;
  const lns = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
  const amount = hasPlans ? Number(f.plans[0].amount) : Number(f.priceAmount);
  const ready = readiness({ kind: f.kind, title: f.title, short: f.short, about: f.about, audiences: f.audiences, included: lns(f.included), excluded: lns(f.excluded), how: lns(f.how), priceAmount: amount > 0 ? amount : undefined, plans: f.plans.filter((p) => p.label && Number(p.amount) > 0), priceUnit: f.priceUnit, duration: f.duration, booking: f.booking, faqs: lns(f.faqs), metaTitle: f.metaTitle, metaDescription: f.metaDescription });
  const lineCount = (t: string) => t.split("\n").filter((x) => x.trim()).length;

  // What customers will see, worked out from the fields as you type.
  const first = hasPlans ? Number(f.plans[0].amount) : Number(f.priceAmount);
  const preview = first > 0 ? `${hasPlans || f.priceFrom ? "From " : ""}${inr(first)}${f.priceUnit ? " " + f.priceUnit : ""}` : f.kind === "soon" ? "Coming soon" : "Pricing on enquiry";

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch(existing ? `/api/catalogue/services/${existing.slug}` : "/api/catalogue/services", { method: existing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, custom }) });
    if (r.ok) { router.push("/catalogue"); router.refresh(); return; }
    setErr((await r.json().catch(() => ({}))).error || "Could not save"); setBusy(false);
  }
  async function del() {
    if (!existing || !confirm(`Delete “${existing.title}”? It disappears from the website within a minute.`)) return;
    await fetch(`/api/catalogue/services/${existing.slug}`, { method: "DELETE" });
    router.push("/catalogue"); router.refresh();
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PageHeader />
      <form onSubmit={save} className="max-w-6xl mx-auto px-4 md:px-6 py-6">
        <Link href="/catalogue" className="text-xs font-bold text-gray-500 hover:text-gray-800">← Plans & Services</Link>
        <div className="flex flex-wrap items-center gap-3 mt-2 mb-6">
          <h1 className="text-2xl font-bold text-gray-900">{existing ? existing.title : "New plan or service"}</h1>
          {existing && <span className="text-[11px] font-bold uppercase tracking-wide bg-blue-50 text-blue-700 rounded px-2 py-1">{KINDS.find(([v]) => v === f.kind)?.[1]}</span>}
        </div>

        <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
          {/* ---- left: content ---- */}
          <div className="space-y-6 min-w-0">
            <Card title="About this plan" hint="Name, type and who it is for">
              <div><Label>Name</Label><input className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} required /></div>
              <div>
                <Label>Type</Label>
                <div className="flex flex-wrap gap-2">
                  {KINDS.map(([v, l]) => <button type="button" key={v} onClick={() => set("kind", v)} className={`text-xs font-semibold px-3 py-2 rounded-lg border ${f.kind === v ? "bg-[#2B70E4] border-[#2B70E4] text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>{l}</button>)}
                </div>
              </div>
              <div>
                <Label>Shown under</Label>
                <div className="flex flex-wrap gap-2">
                  {AUDIENCES.map(([v, l]) => {
                    const on = f.audiences.includes(v);
                    return <button type="button" key={v} onClick={() => set("audiences", on ? f.audiences.filter((x) => x !== v) : [...f.audiences, v])} className={`text-xs font-semibold px-3 py-2 rounded-lg border ${on ? "bg-slate-800 border-slate-800 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>{on ? "✓ " : ""}{l}</button>;
                  })}
                </div>
              </div>
              <div><Label>One-line description</Label><textarea className={inputCls} rows={2} value={f.short} onChange={(e) => set("short", e.target.value)} required /></div>
            </Card>

            <Card title="Explain it" hint="This is what a parent reads before they book. Write it plainly: what it is, who it is for, what happens.">
              <div><Label>Full explanation</Label><textarea className={inputCls} rows={5} value={f.about} onChange={(e) => set("about", e.target.value)} placeholder="Baby massage is a gentle, guided session at home. A trained practitioner shows you simple strokes suited to your baby's age…" /><p className="text-[11px] text-gray-400 mt-1">{f.about.trim().length} characters. At least 80 needed to go live.</p></div>
              <div><Label>How it works (one step per line)</Label><textarea className={`${inputCls} text-[13px] leading-6`} rows={4} value={f.how} onChange={(e) => set("how", e.target.value)} placeholder={"Tell us your needs on WhatsApp\nWe confirm the time and the person\nThe visit happens at your home"} /></div>
              <div><Label>FAQs (one per line: Question | Answer)</Label><textarea className={`${inputCls} text-[13px] leading-6`} rows={4} value={f.faqs} onChange={(e) => set("faqs", e.target.value)} placeholder="When can we start? | Once your doctor says it is fine, usually after the first few weeks." /></div>
              <div><Label>Safety note (optional)</Label><input className={inputCls} value={f.safetyNote} onChange={(e) => set("safetyNote", e.target.value)} placeholder="e.g. Check with your paediatrician first." /></div>
            </Card>

            <Card title="What is included" hint="One item per line. These are the tick marks customers see.">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between"><Label>✓ Included</Label><span className="text-[11px] text-gray-400">{lineCount(f.included)} items</span></div>
                  <textarea className={`${inputCls} font-mono text-[13px] leading-6`} rows={10} value={f.included} onChange={(e) => set("included", e.target.value)} placeholder={"Baby massage\nBaby bathing\n…"} />
                </div>
                <div>
                  <div className="flex items-center justify-between"><Label>✕ Not included</Label><span className="text-[11px] text-gray-400">{lineCount(f.excluded)} items</span></div>
                  <textarea className={`${inputCls} font-mono text-[13px] leading-6`} rows={10} value={f.excluded} onChange={(e) => set("excluded", e.target.value)} placeholder={"Medical advice\n…"} />
                </div>
              </div>
            </Card>

            <Card title="Extra details" hint="Your own fields for internal use. Not shown on the website.">
              <div className="flex justify-end -mt-1 mb-2"><ManageFields entity="plan" label={defs.length ? "Manage fields" : "+ Add a field"} /></div>
              <CustomFieldInputs defs={defs} values={custom} onChange={setCustom} />
            </Card>

            <details className="bg-white rounded-xl border border-gray-200 shadow-sm group">
              <summary className="px-5 py-4 cursor-pointer list-none flex items-center justify-between">
                <span><span className="text-sm font-bold text-gray-900">Search (SEO)</span><span className="text-xs text-gray-400 ml-2">Optional. Written automatically if left empty.</span></span>
                <span className="text-gray-400 text-xs group-open:rotate-180 transition">▼</span>
              </summary>
              <div className="px-5 pb-5 space-y-4 border-t border-gray-100 pt-4">
                <div><Label>Page title</Label><input className={inputCls} value={f.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} /><p className="text-[11px] text-gray-400 mt-1">{f.metaTitle.length} / about 60 characters</p></div>
                <div><Label>Page description</Label><textarea className={inputCls} rows={2} value={f.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} /><p className="text-[11px] text-gray-400 mt-1">{f.metaDescription.length} / about 150 characters. Must be different for every plan.</p></div>
              </div>
            </details>
          </div>

          {/* ---- right: price + actions, stays in view ---- */}
          <aside className="space-y-4 lg:sticky lg:top-20">
            <Card title="Price" hint="Customers see the preview below">
              <div className="rounded-lg bg-slate-900 text-white px-4 py-3">
                <p className="text-[10px] uppercase tracking-widest text-slate-400">On the website</p>
                <p className="text-xl font-bold mt-0.5">{preview}</p>
              </div>

              {!hasPlans && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Price (₹)</Label><input className={inputCls} inputMode="numeric" value={f.priceAmount} onChange={(e) => set("priceAmount", e.target.value)} placeholder="399" /></div>
                    <div><Label>Per</Label><input className={inputCls} value={f.priceUnit} onChange={(e) => set("priceUnit", e.target.value)} placeholder="per session" /></div>
                    <div><Label>Duration</Label><input className={inputCls} value={f.duration} onChange={(e) => set("duration", e.target.value)} placeholder="30 min" /></div>
                    <div><Label>Booking</Label><input className={inputCls} value={f.booking} onChange={(e) => set("booking", e.target.value)} placeholder="Per session" /></div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" checked={f.priceFrom} onChange={(e) => set("priceFrom", e.target.checked)} />Show as “From ₹…”</label>
                </>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Options by duration</Label>
                  <button type="button" onClick={() => set("plans", [...f.plans, { label: "", amount: "" }])} className="text-xs font-bold text-[#2B70E4] -mt-1">+ Add</button>
                </div>
                {hasPlans ? (
                  <div className="space-y-2">
                    {f.plans.map((p, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <input className={inputCls} placeholder="4 hours" value={p.label} onChange={(e) => set("plans", f.plans.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                        <div className="relative w-28 flex-none"><span className="absolute left-2.5 top-2 text-sm text-gray-400">₹</span><input className={`${inputCls} pl-6`} inputMode="numeric" value={p.amount} onChange={(e) => set("plans", f.plans.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} /></div>
                        <button type="button" onClick={() => set("plans", f.plans.filter((_, j) => j !== i))} className="text-gray-300 hover:text-red-500 px-1" aria-label="Remove option">✕</button>
                      </div>
                    ))}
                    <div><Label>Per</Label><input className={inputCls} value={f.priceUnit} onChange={(e) => set("priceUnit", e.target.value)} placeholder="per visit" /></div>
                  </div>
                ) : <p className="text-[11px] text-gray-400">For packages sold in several lengths, e.g. 2 / 4 / 8 hours.</p>}
              </div>
              <div><Label>Note under the price</Label><input className={inputCls} value={f.priceNote} onChange={(e) => set("priceNote", e.target.value)} placeholder="Optional" /></div>
            </Card>

            <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <div className="flex items-center justify-between mb-2"><h2 className="text-sm font-bold text-gray-900">Ready to go live?</h2><span className={`text-[11px] font-bold px-2 py-0.5 rounded ${ready.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{ready.ready ? "Ready" : `${ready.missing.length} to fix`}</span></div>
              <ul className="space-y-1">
                {ready.must.map((c) => <li key={c.label} title={c.help} className={`text-xs flex gap-2 ${c.ok ? "text-gray-400" : "text-gray-800 font-semibold"}`}><span>{c.ok ? "✓" : "○"}</span>{c.label}</li>)}
              </ul>
              {!ready.ready && <p className="text-[11px] text-gray-500 mt-2">You can save now. It stays switched off on the website until these are done.</p>}
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mt-3 mb-1">Nice to have</p>
              <ul className="space-y-1">{ready.tips.map((c) => <li key={c.label} title={c.help} className={`text-xs flex gap-2 ${c.ok ? "text-gray-400" : "text-gray-600"}`}><span>{c.ok ? "✓" : "○"}</span>{c.label}</li>)}</ul>
            </section>
            {err && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{err}</p>}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2">
              <button disabled={busy} className="w-full text-sm font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] py-2.5 rounded-lg disabled:opacity-60">{busy ? "Saving…" : existing ? "Save changes" : "Create"}</button>
              <Link href="/catalogue" className="block text-center text-xs font-bold text-gray-600 border border-gray-300 py-2 rounded-lg hover:bg-gray-50">Cancel</Link>
              {existing && <button type="button" onClick={del} className="w-full text-xs font-bold text-red-600 py-2 rounded-lg hover:bg-red-50">Delete this {f.kind === "package" ? "plan" : "service"}</button>}
              <p className="text-[11px] text-gray-400 text-center pt-1">Live on the website within a minute of saving.</p>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}
