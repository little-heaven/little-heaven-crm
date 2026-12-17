import { OPS_ROLES } from "@/lib/server/auth";
import { col, newId, out } from "@/lib/server/db";
import { json, readJson, text } from "@/lib/server/http";
import { requireOperationalModule } from "@/lib/server/modules";
import { guarded } from "@/lib/server/route";

export const GET = guarded<{ module: string }>(OPS_ROLES, async (_u, _r, { module }) => {
  requireOperationalModule(module);
  return json((await (await col("admin_operational_records")).find({ module }).sort({ created_at: -1 }).toArray()).map(out));
});

export const POST = guarded<{ module: string }>(OPS_ROLES, async (_u, request, { module }) => {
  requireOperationalModule(module);
  const body = await readJson(request);
  const now = new Date();
  const doc = { _id: newId(), module, title: text(body, "title", { min: 2, max: 255, required: true })!, subtitle: text(body, "subtitle", { max: 500 }) ?? "",
    status: text(body, "status", { min: 2, max: 120, required: true })!, owner: text(body, "owner", { max: 255 }) ?? "Operations",
    date_label: text(body, "date_label", { max: 255 }) ?? "", value: text(body, "value", { max: 255 }) ?? "", created_at: now, updated_at: now };
  await (await col("admin_operational_records")).insertOne(doc as never);
  return json(out(doc), 201);
});
