import { OPS_ROLES } from "@/lib/server/auth";
import { col, out } from "@/lib/server/db";
import { HttpError, json, readJson, text } from "@/lib/server/http";
import { requireOperationalModule } from "@/lib/server/modules";
import { guarded, uuid } from "@/lib/server/route";

export const PATCH = guarded<{ module: string; recordId: string }>(OPS_ROLES, async (_u, request, { module, recordId }) => {
  requireOperationalModule(module);
  const id = uuid(recordId, "record id");
  const body = await readJson(request);
  const set: Record<string, string> = {};
  for (const [key, min, max] of [["title", 2, 255], ["subtitle", 0, 500], ["status", 2, 120], ["owner", 0, 255], ["date_label", 0, 255], ["value", 0, 255]] as const) {
    const value = text(body, key, { min, max }); if (value !== undefined) set[key] = value;
  }
  const row = await (await col("admin_operational_records")).findOneAndUpdate({ _id: id, module } as never, { $set: { ...set, updated_at: new Date() } }, { returnDocument: "after" });
  if (!row) throw new HttpError(404, "Operational record not found");
  return json(out(row));
});
