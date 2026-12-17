import { OPS_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { HttpError, json, readJson } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { parseService, serviceOut } from "@/lib/server/services";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const PATCH = guarded<{ serviceId: string }>(OPS_ROLES, async (_user, request, { serviceId }) => {
  const id = uuid(serviceId, "service id");
  const values = parseService(await readJson(request), false);
  const services = await col("services");
  if (values.name && await services.findOne({ name: { $regex: `^${escape(values.name)}$`, $options: "i" }, _id: { $ne: id } } as never))
    throw new HttpError(409, "A service with this name already exists");
  const updated = await services.findOneAndUpdate({ _id: id } as never, { $set: { ...values, updated_at: new Date() }, $inc: { version: 1 } }, { returnDocument: "after" });
  if (!updated) throw new HttpError(404, "Service not found");
  return json(serviceOut(updated));
});
