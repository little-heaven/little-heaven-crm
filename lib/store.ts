// Tiny storage layer. MongoDB when MONGODB_URI is set, otherwise a local JSON file (development only).
import { promises as fs } from "fs";
import path from "path";
import { MongoClient } from "mongodb";

type Doc = { id: string; [k: string]: unknown };

let client: Promise<MongoClient> | null = null;
export const mongo = () => (client ??= new MongoClient(process.env.MONGODB_URI as string, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 }).connect());
export const dbError = (e: unknown) => { client = null; return `Cannot reach the database (${(e as Error).message.split("\n")[0]}). In MongoDB Atlas > Network Access, allow 0.0.0.0/0 and check MONGODB_URI.`; };
const useMongo = () => !!process.env.MONGODB_URI;

const file = (name: string) => path.join(process.cwd(), ".data", `${name}.json`);
async function readFile(name: string): Promise<Doc[]> {
  try { return JSON.parse(await fs.readFile(file(name), "utf8")); } catch { return []; }
}
async function writeFile(name: string, docs: Doc[]) {
  await fs.mkdir(path.dirname(file(name)), { recursive: true });
  await fs.writeFile(file(name), JSON.stringify(docs, null, 2));
}
const col = async (name: string) => (await mongo()).db(process.env.MONGODB_DB || "little_heaven").collection<Doc>(name);

export const store = {
  async list(name: string): Promise<Doc[]> {
    if (useMongo()) return (await (await col(name)).find({}, { projection: { _id: 0 } }).toArray()) as unknown as Doc[];
    return readFile(name);
  },
  async get(name: string, id: string): Promise<Doc | null> {
    return (await this.list(name)).find((d) => d.id === id) ?? null;
  },
  async put(name: string, doc: Doc): Promise<void> {
    if (useMongo()) { await (await col(name)).replaceOne({ id: doc.id }, doc, { upsert: true }); return; }
    const all = await readFile(name);
    const i = all.findIndex((d) => d.id === doc.id);
    if (i >= 0) all[i] = doc; else all.push(doc);
    await writeFile(name, all);
  },
  async remove(name: string, id: string): Promise<void> {
    if (useMongo()) { await (await col(name)).deleteOne({ id }); return; }
    await writeFile(name, (await readFile(name)).filter((d) => d.id !== id));
  },
};
