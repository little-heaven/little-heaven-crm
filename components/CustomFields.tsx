"use client";
import { useEffect, useState } from "react";
import { inputCls, Select } from "./ui";
import FieldManager from "./FieldManager";
import type { FieldDef, FieldEntity, FieldValue, FieldValues } from "@/lib/fieldTypes";

// Load the field definitions for leads or plans.
export function useFieldDefs(entity: FieldEntity) {
  const [defs, setDefs] = useState<FieldDef[]>([]);
  useEffect(() => {
    const load = () => fetch("/api/fields").then((r) => r.json()).then((d) => setDefs((d.fields || []).filter((f: FieldDef) => f.entity === entity))).catch(() => {});
    load();
    window.addEventListener("lh-fields-changed", load);
    return () => window.removeEventListener("lh-fields-changed", load);
  }, [entity]);
  return defs;
}

// Small "Manage fields" link that opens the editor in a popup, so there is no separate settings page.
export function ManageFields({ entity, label = "Manage fields" }: { entity: FieldEntity; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-bold text-[#2B70E4] hover:underline">{label}</button>
      {open && <FieldManager entity={entity} onClose={() => setOpen(false)} />}
    </>
  );
}

export function showValue(d: FieldDef, v: FieldValue | undefined): string {
  if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "—";
  if (d.type === "checkbox") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.join(", ");
  if (d.type === "date") return new Date(`${v}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  return String(v);
}

const Lbl = ({ d }: { d: FieldDef }) => <span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">{d.label}{d.required && <span className="text-red-500"> *</span>}</span>;

export default function CustomFieldInputs({ defs, values, onChange }: { defs: FieldDef[]; values: FieldValues; onChange: (v: FieldValues) => void }) {
  if (!defs.length) return null;
  const set = (k: string, v: FieldValue) => onChange({ ...values, [k]: v });
  return (
    <div className="space-y-3">
      {defs.map((d) => {
        const v = values[d.key];
        if (d.type === "checkbox") return (
          <label key={d.key} className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={v === true} onChange={(e) => set(d.key, e.target.checked)} />{d.label}{d.required && <span className="text-red-500">*</span>}</label>
        );
        return (
          <div key={d.key}>
            <Lbl d={d} />
            {d.type === "longtext" ? <textarea className={inputCls} rows={3} value={String(v ?? "")} onChange={(e) => set(d.key, e.target.value)} />
            : d.type === "dropdown" ? (
              <Select className="w-full" value={String(v ?? "")} onChange={(e) => set(d.key, e.target.value)}>
                <option value="">Select…</option>
                {d.options?.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            ) : d.type === "multiselect" ? (
              <div className="flex flex-wrap gap-1.5">
                {d.options?.map((o) => {
                  const cur = Array.isArray(v) ? v : [];
                  const on = cur.includes(o);
                  return <button type="button" key={o} onClick={() => set(d.key, on ? cur.filter((x) => x !== o) : [...cur, o])} className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${on ? "bg-[#2B70E4] border-[#2B70E4] text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>{o}</button>;
                })}
              </div>
            ) : <input className={inputCls} type={d.type === "number" ? "number" : d.type === "date" ? "date" : "text"} value={String(v ?? "")} onChange={(e) => set(d.key, d.type === "number" ? e.target.value : e.target.value)} />}
          </div>
        );
      })}
    </div>
  );
}
