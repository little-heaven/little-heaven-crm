import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, HttpError, json, readJson, text } from "@/lib/server/http";
import { requireOperationalModule } from "@/lib/server/modules";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PATCH = handle(async (request: Request, { params }: { params: Promise<{ module: string; recordId: string }> }) => {
  await requireRole(request, OPS_ROLES);
  const { module, recordId } = await params; requireOperationalModule(module);
  if (!UUID.test(recordId)) throw new HttpError(422, "Invalid record id");
  const body = await readJson(request);
  const fields: [string, string | undefined][] = [
    ["title", text(body, "title", { min: 2, max: 255 })], ["subtitle", text(body, "subtitle", { max: 500 })],
    ["status", text(body, "status", { min: 2, max: 120 })], ["owner", text(body, "owner", { max: 255 })],
    ["date_label", text(body, "date_label", { max: 255 })], ["value", text(body, "value", { max: 255 })],
  ];
  const set = fields.filter(([, v]) => v !== undefined);
  const sql = set.length
    ? `UPDATE admin_operational_records SET ${set.map(([k], i) => `${k} = $${i + 3}`).join(", ")}, updated_at = now() WHERE id = $1 AND module = $2`
    : "UPDATE admin_operational_records SET updated_at = updated_at WHERE id = $1 AND module = $2";
  const rows = await query(`${sql} RETURNING id, module, title, subtitle, status, owner, date_label, value, created_at, updated_at`,
    [recordId, module, ...set.map(([, v]) => v)]);
  if (!rows[0]) throw new HttpError(404, "Operational record not found");
  return json(rows[0]);
});
