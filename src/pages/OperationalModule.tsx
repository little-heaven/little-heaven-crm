import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type OperationalRecord } from "../api/client";
import { PaymentsModule } from "./PaymentsModule";
import { AuditLogsModule } from "./AuditLogsModule";
import { AnalyticsModule } from "./AnalyticsModule";
import { MilestoneReviewsModule } from "./MilestoneReviewsModule";
import { LiveOperationsModule } from "./LiveOperationsModule";
import { ConsultationsModule } from "./ConsultationsModule";
import { ObservationsModule } from "./ObservationsModule";
import { FeedbackModule } from "./FeedbackModule";
import { IncidentsModule } from "./IncidentsModule";

type RecordRow = { id: string; title: string; subtitle: string; status: string; owner: string; date: string; value: string };
type ModuleDefinition = { title: string; eyebrow: string; description: string; action: string; nextStatus: string; owners?: string[]; readOnly?: boolean };

// Metadata only: persisted records must come from a domain API or an explicit
// operator action. The production bundle never seeds demonstration data.
const modules: Record<string, ModuleDefinition> = {
  "live-operations": { title: "Live Operations", eyebrow: "Today's care", description: "Track active visits and update operational visit status.", action: "Advance status", nextStatus: "Arrived", owners: ["Ananya Rao", "Kavya Sharma", "Meera Nair"] },
  consultations: { title: "Consultations", eyebrow: "Specialist care", description: "Review persisted consultation requests and scheduled specialist care.", action: "", nextStatus: "", readOnly: true },
  subscriptions: { title: "Subscriptions", eyebrow: "Plans", description: "Review active 30-day care plans, renewal dates and subscription states from parent bookings.", action: "", nextStatus: "", readOnly: true },
  loyalty: { title: "Loyalty", eyebrow: "Family rewards", description: "Review persisted family points balances from the loyalty ledger.", action: "", nextStatus: "", readOnly: true },
  referrals: { title: "Referrals", eyebrow: "Refer & earn", description: "Review persisted referral registrations and qualification state.", action: "", nextStatus: "", readOnly: true },
  content: { title: "Content", eyebrow: "Parent education", description: "Review educational content persisted for the parent app.", action: "", nextStatus: "", readOnly: true },
  incidents: { title: "Incidents", eyebrow: "Safety operations", description: "Review safety incidents reported against real visits.", action: "", nextStatus: "", readOnly: true },
  consent: { title: "Consent", eyebrow: "Privacy controls", description: "Review parent consent records from the consent ledger.", action: "", nextStatus: "", readOnly: true },
  settings: { title: "Settings", eyebrow: "Workspace", description: "Configure persisted operational defaults for this workspace.", action: "Save settings", nextStatus: "Saved", owners: ["System", "Operations"] },
};

export function OperationalModule() {
  const { moduleId = "" } = useParams();
  if (moduleId === "payments") return <PaymentsModule />;
  if (moduleId === "audit-logs") return <AuditLogsModule />;
  if (moduleId === "analytics") return <AnalyticsModule />;
  if (moduleId === "milestone-reviews") return <MilestoneReviewsModule />;
  if (moduleId === "live-operations") return <LiveOperationsModule />;
  if (moduleId === "consultations") return <ConsultationsModule />;
  if (moduleId === "observations") return <ObservationsModule />;
  if (moduleId === "feedback") return <FeedbackModule />;
  if (moduleId === "incidents") return <IncidentsModule />;
  return <OperationalRecordsModule moduleId={moduleId} />;
}

function OperationalRecordsModule({ moduleId }: { moduleId: string }) {
  const definition = modules[moduleId];
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const fromApi = (row: OperationalRecord): RecordRow => ({ id: row.id, title: row.title, subtitle: row.subtitle, status: row.status, owner: row.owner, date: row.date_label, value: row.value });
  const load = async () => {
    if (!definition) return;
    setLoading(true);
    try { setRows((await (definition.readOnly ? api.listOperationalFeed(moduleId) : api.listOperationalRecords(moduleId))).map(fromApi)); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : "Unable to load operational records"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [moduleId]);
  const filtered = useMemo(() => rows.filter((row) => `${row.title} ${row.subtitle} ${row.status} ${row.owner}`.toLowerCase().includes(query.toLowerCase())), [query, rows]);
  if (!definition) return <p className="rounded-xl bg-red-50 p-5 text-red-700">Module not found.</p>;
  const act = async (id: string) => {
    if (definition.readOnly) return;
    const saved = await api.updateOperationalRecord(moduleId, id, { status: definition.nextStatus, date_label: `Updated ${new Date().toLocaleString("en-IN")}` });
    setRows((current) => current.map((row) => row.id === id ? fromApi(saved) : row));
    setMessage(`${definition.title} record updated.`);
  };
  const assign = async (id: string, owner: string) => {
    if (definition.readOnly) return;
    const current = rows.find((row) => row.id === id);
    const saved = await api.updateOperationalRecord(moduleId, id, { owner, status: current?.status === "Unassigned" ? "Assigned" : current?.status });
    setRows((items) => items.map((row) => row.id === id ? fromApi(saved) : row));
    setMessage("Assignment saved.");
  };
  const add = async () => {
    const saved = await api.createOperationalRecord(moduleId, { title: `New ${definition.title.toLowerCase()} record`, subtitle: "Operator-created workflow item", status: "Draft", owner: definition.owners?.[0] || "Operations", date_label: new Date().toLocaleDateString("en-IN"), value: "Needs review" });
    setRows((current) => [fromApi(saved), ...current]);
    setMessage("Record created.");
  };
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">{definition.eyebrow}</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">{definition.title}</h1><p className="mt-1 max-w-3xl text-ink-soft">{definition.description}</p></div>{!definition.readOnly && <button onClick={() => void add()} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">+ Add record</button>}</div>
    {message && <div className="flex justify-between rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"><span>{message}</span><button onClick={() => setMessage("")}>×</button></div>}
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Total records" value={String(rows.length)} /><Metric label="Needs attention" value={String(rows.filter((row) => /pending|open|due|draft|unassigned|follow-up/i.test(row.status)).length)} /><Metric label={definition.readOnly ? "Source" : "Updated"} value={definition.readOnly ? "Live" : String(rows.filter((row) => row.status === definition.nextStatus).length)} /></div>
    <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><div className="flex flex-wrap justify-between gap-3"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${definition.title.toLowerCase()}`} className="w-full max-w-sm rounded-xl border border-ink/15 px-4 py-3 text-sm" /><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh records</button></div><div className="mt-5 overflow-x-auto">{loading ? <p className="p-8 text-center text-ink-soft">Loading records…</p> : <table className="w-full min-w-[850px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Record</th><th>Status</th><th>Owner / assignee</th><th>Date</th><th>Value</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/10">{filtered.map((row) => <tr key={row.id}><td className="py-4"><p className="font-semibold text-ink">{row.title}</p><p className="text-xs text-ink-soft">{row.id.slice(0, 8).toUpperCase()} · {row.subtitle}</p></td><td><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold text-blue">{row.status}</span></td><td>{definition.owners ? <select value={row.owner} onChange={(event) => void assign(row.id, event.target.value)} className="rounded-lg border border-ink/15 bg-white p-2"><option value="Unassigned">Unassigned</option>{definition.owners.map((owner) => <option key={owner}>{owner}</option>)}</select> : row.owner}</td><td className="text-ink-soft">{row.date}</td><td className="font-medium text-ink">{row.value}</td><td>{definition.readOnly ? <span className="text-xs text-ink-soft">View only</span> : <button onClick={() => void act(row.id)} className="rounded-lg bg-blue px-3 py-2 text-xs font-semibold text-white">{definition.action}</button>}</td></tr>)}</tbody></table>}{!loading && !filtered.length && <p className="p-8 text-center text-ink-soft">No persisted records found.</p>}</div></section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>; }
