import { randomUUID } from "node:crypto";
import { MongoClient, type Collection, type Db, type Document } from "mongodb";

/* Collections mirror the former relational tables (snake_case fields, string UUID `_id`,
   enum values stored in their lowercase API form, timestamps as BSON dates). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Doc = Record<string, any>;

const g = globalThis as unknown as { __lhMongo?: Promise<Db> };

async function connect(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured");
  const client = await new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 }).connect();
  const db = client.db(process.env.MONGODB_DB || "little_heaven");
  await Promise.all([
    db.collection("sessions").createIndex({ refresh_token_hash: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ user_id: 1, device_id: 1 }),
    db.collection("users").createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } }),
    db.collection("users").createIndex({ phone_number: 1 }, { unique: true }),
    db.collection("admin_operational_records").createIndex({ module: 1, created_at: -1 }),
    db.collection("change_audits").createIndex({ created_at: -1 }),
    db.collection("bookings").createIndex({ scheduled_start: 1 }),
  ]);
  return db;
}

export const database = (): Promise<Db> => (g.__lhMongo ??= connect().catch(error => { g.__lhMongo = undefined; throw error; }));
export const col = async (name: string): Promise<Collection<Document>> => (await database()).collection(name);
export const newId = () => randomUUID();

/** Rename Mongo's `_id` to the API's `id`. */
export function out<T extends Doc>(doc: T): Omit<T, "_id"> & { id: string } {
  const { _id, ...rest } = doc;
  return { id: _id, ...rest } as Omit<T, "_id"> & { id: string };
}

/** Load documents by id and return them keyed by id (the document-store replacement for a join). */
export async function byId(name: string, ids: unknown[]): Promise<Map<string, Doc>> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string"))];
  if (!unique.length) return new Map();
  const docs = await (await col(name)).find({ _id: { $in: unique } } as never).toArray();
  return new Map(docs.map(doc => [doc._id as unknown as string, doc]));
}

export const audit = async (actor: string, resource_type: string, resource_id: string, field_changed: string, change_summary: string) =>
  (await col("change_audits")).insertOne({ _id: newId(), actor_user_id: actor, resource_type, resource_id, field_changed, change_summary, created_at: new Date(), updated_at: new Date() } as never);
