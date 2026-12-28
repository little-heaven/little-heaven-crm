"use client";
import { useEffect, useState } from "react";
import { inputCls, Select } from "./ui";
import { FIELD_TYPES, type FieldDef, type FieldEntity } from "@/lib/fieldTypes";

type Draft = { key?: string; label: string; type: string; options: string; required: boolean };
const blank: Draft = { label: "", type: "text", options: "", required: false };
const TYPE_LABEL = Object.fromEntries(FIELD_TYPES) as Record<string, string>;

// Add, edit, reorder and delete custom fields without leaving the page you are on.
export default function FieldManager({ entity, onClose }: { entity: FieldEntity; onClose: () => void }) {
  const [fields, setFields] = useState<FieldDef[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const noun = entity === "lead" ? "lead" : "plan";

  useEffect(() => {
    fetch("/api/fields").then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Could not load fields"); setFields(d.fields); }).catch((e) => setError(e.message));
  }, []);

  async function persist(next: FieldDef[]) {
    setBusy(true); setError("");
    const r = await fetch("/api/fields", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: next }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(d.error || "Could not save"); return false; }
    setFields(d.fields);
    window.dispatchEvent(new Event("lh-fields-changed"));
    return true;
  }
  async function saveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !fields) return;
    const def = { key: draft.key, label: draft.label, entity, type: draft.type, options: draft.options, required: draft.required } as unknown as FieldDef;
    const next = draft.key ? fields.map((f) => (f.key === draft.key && f.entity === entity ? def : f)) : [...fields, def];
    if (await persist(next)) setDraft(null);
  }
  const list = (fields || []).filter((f) => f.entity === entity);
  const move = (key: string, dir: -1 | 1) => {
    if (!fields) return;
    const same = [...list];
    const i = same.findIndex((f) => f.key === key), j = i + dir;
    if (j < 0 || j >= same.length) return;
    [same[i], same[j]] = [same[j], same[i]];
    persist([...fields.filter((f) => f.entity !== entity), ...same]);
  };
  const remove = (f: FieldDef) => {
    if (fields && confirm(`Delete the field “${f.label}”? Values already saved stay in the database but are no longer shown.`)) persist(fields.filter((x) => !(x.key === f.key && x.entity === f.entity)));
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">{draft ? (draft.key ? "Edit field" : `New ${noun} field`) : `${entity === "lead" ? "Lead" : "Plan"} fields`}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{draft ? "Changes apply straight away." : entity === "lead" ? "Your own inputs and dropdowns on every lead." : "Your own inputs for each plan. Not shown on the website."}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-lg leading-none" aria-label="Close">✕</button>
        </div>
        {error && <p className="text-sm text-red-700 bg-red-50 border-b border-red-200 px-5 py-2">{error}</p>}

        {draft ? (
          <form onSubmit={saveDraft} className="p-5 space-y-4">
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
              <button type="button" onClick={() => setDraft(null)} className="text-xs font-bold text-gray-600 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-100">Back</button>
              <button disabled={busy} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 py-2 rounded-lg disabled:opacity-60">{busy ? "Saving…" : "Save field"}</button>
            </div>
          </form>
        ) : (
          <div>
            {!fields && !error && <p className="px-5 py-8 text-center text-sm text-gray-500">Loading…</p>}
            {fields && list.length === 0 && <p className="px-5 py-8 text-center text-sm text-gray-400">No custom fields yet.</p>}
            <ul className="divide-y divide-gray-100">
              {list.map((f, i) => (
                <li key={f.key} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex flex-col">
                    <button disabled={i === 0 || busy} onClick={() => move(f.key, -1)} className="text-[10px] text-gray-400 hover:text-gray-700 disabled:opacity-20" aria-label="Move up">▲</button>
                    <button disabled={i === list.length - 1 || busy} onClick={() => move(f.key, 1)} className="text-[10px] text-gray-400 hover:text-gray-700 disabled:opacity-20" aria-label="Move down">▼</button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{f.label}{f.required && <span className="text-red-500"> *</span>}</p>
                    <p className="text-xs text-gray-400 truncate">{TYPE_LABEL[f.type]}{f.options ? ` · ${f.options.join(", ")}` : ""}</p>
                  </div>
                  <button onClick={() => setDraft({ key: f.key, label: f.label, type: f.type, options: (f.options || []).join("\n"), required: !!f.required })} className="text-xs font-bold text-blue-700 hover:underline">Edit</button>
                  <button onClick={() => remove(f)} className="text-xs font-bold text-red-600 hover:underline">Delete</button>
                </li>
              ))}
            </ul>
            <div className="px-5 py-4 border-t border-gray-100">
              <button onClick={() => setDraft(blank)} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-lg">+ Add field</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
