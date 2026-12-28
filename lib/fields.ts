import { store } from "./store";

// Custom fields you define in Settings, for leads and for plans/services.
export const FIELD_TYPES = [
  ["text", "Text"], ["longtext", "Long text"], ["number", "Number"], ["date", "Date"],
  ["dropdown", "Dropdown (one choice)"], ["multiselect", "Multi-select (several choices)"], ["checkbox", "Checkbox (yes / no)"],
] as const;
export type FieldType = (typeof FIELD_TYPES)[number][0];
export type FieldEntity = "lead" | "plan";
export type FieldDef = { key: string; label: string; entity: FieldEntity; type: FieldType; options?: string[]; required?: boolean };
export type FieldValue = string | number | boolean | string[];
export type FieldValues = Record<string, FieldValue>;

const TYPES = FIELD_TYPES.map((t) => t[0]) as string[];
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

export async function getFields(): Promise<FieldDef[]> {
  const doc = (await store.get("fields", "main")) as unknown as { fields?: FieldDef[] } | null;
  return doc?.fields ?? [];
}

// Validate a list of field definitions from the Settings screen.
export function parseDefs(input: unknown): { fields?: FieldDef[]; error?: string } {
  if (!Array.isArray(input)) return { error: "Invalid fields" };
  const seen = new Set<string>();
  const out: FieldDef[] = [];
  for (const raw of input as Record<string, unknown>[]) {
    const label = String(raw.label ?? "").trim().slice(0, 60);
    if (!label) return { error: "Every field needs a name" };
    const entity = raw.entity === "plan" ? "plan" : "lead";
    const type = String(raw.type);
    if (!TYPES.includes(type)) return { error: `“${label}” has an invalid type` };
    let key = String(raw.key || "") || slug(label);
    if (!key) return { error: `“${label}” needs letters or numbers in its name` };
    while (seen.has(`${entity}:${key}`)) key += "_2";
    seen.add(`${entity}:${key}`);
    const options = (Array.isArray(raw.options) ? raw.options : String(raw.options ?? "").split("\n")).map((o) => String(o).trim()).filter(Boolean);
    if ((type === "dropdown" || type === "multiselect") && options.length < 1) return { error: `“${label}” needs at least one option` };
    out.push({ key, label, entity, type: type as FieldType, ...(type === "dropdown" || type === "multiselect" ? { options: Array.from(new Set(options)) } : {}), ...(raw.required ? { required: true } : {}) });
  }
  return { fields: out };
}

// Keep only known fields, coerce each value to its type, and enforce "required".
export function cleanValues(defs: FieldDef[], entity: FieldEntity, input: unknown): { values: FieldValues; error?: string } {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const values: FieldValues = {};
  for (const d of defs.filter((x) => x.entity === entity)) {
    const v = src[d.key];
    let val: FieldValue | undefined;
    if (d.type === "checkbox") val = v === true || v === "true";
    else if (d.type === "multiselect") { const a = (Array.isArray(v) ? v : []).map(String).filter((x) => d.options?.includes(x)); if (a.length) val = a; }
    else if (d.type === "dropdown") { if (typeof v === "string" && d.options?.includes(v)) val = v; }
    else if (d.type === "number") { const n = Number(String(v ?? "").replace(/,/g, "")); if (String(v ?? "").trim() !== "" && Number.isFinite(n)) val = n; }
    else if (d.type === "date") { if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) val = v; }
    else { const t = String(v ?? "").trim().slice(0, d.type === "longtext" ? 2000 : 200); if (t) val = t; }
    if (val === undefined || val === false) { if (d.required && d.type !== "checkbox") return { values, error: `${d.label} is required` }; if (d.type === "checkbox" && d.required) return { values, error: `${d.label} must be ticked` }; continue; }
    values[d.key] = val;
  }
  return { values };
}
