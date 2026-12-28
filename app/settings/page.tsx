"use client";
import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { inputCls, Select } from "@/components/ui";
import { FIELD_TYPES, type FieldDef, type FieldEntity } from "@/lib/fieldTypes";

type Draft = { key?: string; label: string; entity: FieldEntity; type: string; options: string; required: boolean };
const blank = (entity: FieldEntity): Draft => ({ label: "", entity, type: "text", options: "", required: false });
const TYPE_LABEL = Object.fromEntries(FIELD_TYPES) as Record<string, string>;
const SECTIONS: [FieldEntity, string, string][] = [
  ["lead", "Lead fields", "Extra details you capture on every lead, such as baby's age or how they found you. They appear when adding a lead and on each lead."],
  ["plan", "Plan & service fields", "Extra details for your own use on each plan or service, such as an internal code or a team owner. They are not shown on the website."],
];

export default function SettingsPage() {
  const [fields, setFields] = useState<FieldDef[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/fields").then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Could not load fields"); setFields(d.fields); }).catch((e) => setError(e.message));
  }, []);

  async function persist(next: FieldDef[]) {
    setBusy(true); setError("");
    const r = await fetch("/api/fields", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: next }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(d.error || "Could not save"); return false; }
    setFields(d.fields); return true;
  }
  async function saveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !fields) return;
    const def = { key: draft.key, label: draft.label, entity: draft.entity, type: draft.type, options: draft.options, required: draft.required };
    const next = draft.key ? fields.map((f) => (f.key === draft.key && f.entity === draft.entity ? (def as unknown as FieldDef) : f)) : [...fields, def as unknown as FieldDef];
    if (await persist(next)) setDraft(null);
  }
  const move = (entity: FieldEntity, key: string, dir: -1 | 1) => {
    if (!fields) return;
    const same = fields.filter((f) => f.entity === entity);
    const i = same.findIndex((f) => f.key === key), j = i + dir;
    if (j < 0 || j >= same.length) return;
    [same[i], same[j]] = [same[j], same[i]];
    persist([...fields.filter((f) => f.entity !== entity), ...same]);
  };
  const remove = (f: FieldDef) => {
    if (fields && confirm(`Delete the field “${f.label}”? Values already saved stay in the database but are no longer shown.`)) persist(fields.filter((x) => !(x.key === f.key && x.entity === f.entity)));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <PageHeader />
      <main className="max-w-3xl mx-auto px-4 md:px-6 py-6">
        <h1 className="text-2xl font-bold text-gray-900">Custom fields</h1>
        <p className="text-sm text-gray-500 mt-0.5 mb-6">Add your own inputs and dropdowns to leads and plans. Changes apply straight away.</p>
        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2 mb-4">{error}</p>}
        {!fields && !error && <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-gray-500">Loading…</div>}

        {fields && SECTIONS.map(([entity, title, hint]) => {
          const list = fields.filter((f) => f.entity === entity);
          return (
            <section key={entity} className="bg-white rounded-xl border border-gray-200 shadow-sm mb-6">
              <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
                <div><h2 className="text-sm font-bold text-gray-900">{title}</h2><p className="text-xs text-gray-500 mt-0.5 max-w-lg">{hint}</p></div>
                <button onClick={() => setDraft(blank(entity))} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-lg whitespace-nowrap">+ Add field</button>
              </div>
              {list.length === 0 ? <p className="px-5 py-8 text-center text-sm text-gray-400">No custom fields yet.</p> : (
                <ul className="divide-y divide-gray-100">
                  {list.map((f, i) => (
                    <li key={f.key} className="px-5 py-3 flex items-center gap-3">
                      <div className="flex flex-col">
                        <button disabled={i === 0 || busy} onClick={() => move(entity, f.key, -1)} className="text-[10px] text-gray-400 hover:text-gray-700 disabled:opacity-20" aria-label="Move up">▲</button>
                        <button disabled={i === list.length - 1 || busy} onClick={() => move(entity, f.key, 1)} className="text-[10px] text-gray-400 hover:text-gray-700 disabled:opacity-20" aria-label="Move down">▼</button>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900">{f.label}{f.required && <span className="text-red-500"> *</span>}</p>
                        <p className="text-xs text-gray-400 truncate">{TYPE_LABEL[f.type]}{f.options ? ` · ${f.options.join(", ")}` : ""}</p>
                      </div>
                      <button onClick={() => setDraft({ key: f.key, label: f.label, entity: f.entity, type: f.type, options: (f.options || []).join("\n"), required: !!f.required })} className="text-xs font-bold text-blue-700 hover:underline">Edit</button>
                      <button onClick={() => remove(f)} className="text-xs font-bold text-red-600 hover:underline">Delete</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </main>

      {draft && (
        <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4" onClick={() => setDraft(null)}>
          <form onSubmit={saveDraft} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900">{draft.key ? "Edit field" : `New ${draft.entity === "lead" ? "lead" : "plan"} field`}</h2>
            <label className="block"><span className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Field name</span><input className={inputCls} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="Baby's age" required autoFocus /></label>
            <label className="block"><span className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Type</span>
              <Select className="w-full" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>{FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            </label>
            {(draft.type === "dropdown" || draft.type === "multiselect") && (
              <label className="block"><span className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1">Options</span>
                <textarea className={inputCls} rows={5} value={draft.options} onChange={(e) => setDraft({ ...draft, options: e.target.value })} placeholder={"Instagram\nGoogle\nReferral"} required />
                <span className="block text-xs text-gray-400 mt-1">One option per line.</span>
              </label>
            )}
            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={draft.required} onChange={(e) => setDraft({ ...draft, required: e.target.checked })} />Required</label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(null)} className="text-xs font-bold text-gray-600 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-100">Cancel</button>
              <button disabled={busy} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 py-2 rounded-lg disabled:opacity-60">{busy ? "Saving…" : "Save field"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
