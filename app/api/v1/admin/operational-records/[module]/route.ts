import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, HttpError, json, readJson, text } from "@/lib/server/http";
import { requireOperationalModule } from "@/lib/server/modules";

type Ctx = { params: Promise<{ module: string }> };
const columns = "id, module, title, subtitle, status, owner, date_label, value, created_at, updated_at";

export const GET = handle(async (request: Request, { params }: Ctx) => {
  await requireRole(request, OPS_ROLES);
  const { module } = await params; requireOperationalModule(module);
  return json(await query(`SELECT ${columns} FROM admin_operational_records WHERE module = $1 ORDER BY created_at DESC`, [module]));
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  await requireRole(request, OPS_ROLES);
  const { module } = await params; requireOperationalModule(module);
  const body = await readJson(request);
  const row = (await query(
    `INSERT INTO admin_operational_records (id, module, title, subtitle, status, owner, date_label, value)
     VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7) RETURNING ${columns}`,
    [module, text(body, "title", { min: 2, max: 255, required: true }), text(body, "subtitle", { max: 500 }) ?? "",
     text(body, "status", { min: 2, max: 120, required: true }), text(body, "owner", { max: 255 }) ?? "Operations",
     text(body, "date_label", { max: 255 }) ?? "", text(body, "value", { max: 255 }) ?? ""]))[0];
  if (!row) throw new HttpError(500, "Record could not be created");
  return json(row, 201);
});
