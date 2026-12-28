// Field types shared by the browser and the server. Keep this file free of server-only imports.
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

