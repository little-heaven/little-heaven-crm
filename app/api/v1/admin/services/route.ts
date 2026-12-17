import { OPS_ROLES } from "@/lib/server/auth";
import { col, newId } from "@/lib/server/db";
import { HttpError, json, readJson } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";
import { parseService, serviceOut } from "@/lib/server/services";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const GET = guarded(OPS_ROLES, async () =>
  json((await (await col("services")).find({}).sort({ created_at: 1 }).toArray()).map(serviceOut)));

export const POST = guarded(OPS_ROLES, async (_user, request) => {
  const values = parseService(await readJson(request), true);
  const services = await col("services");
  if (await services.findOne({ name: { $regex: `^${escape(values.name)}$`, $options: "i" } })) throw new HttpError(409, "A service with this name already exists");
  const doc = { _id: newId(), ...values, version: 1, archived_at: null, created_at: new Date(), updated_at: new Date() };
  await services.insertOne(doc as never);
  return json(serviceOut(doc), 201);
});
