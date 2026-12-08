import { useEffect, useState } from "react";
import { api, type AuditLog } from "../api/client";

export function AuditLogsModule() {
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { api.listAuditLogs().then(setRows).catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load audit logs")); }, []);
  return <div className="space-y-6"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Accountability</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Audit Logs</h1><p className="mt-1 text-ink-soft">Administrative changes recorded by the API.</p></div>{error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}<section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Time</th><th>Resource</th><th>Field</th><th>Change</th><th>Actor</th></tr></thead><tbody className="divide-y divide-ink/10">{rows.map(row => <tr key={row.id}><td className="py-4 text-ink-soft">{new Date(row.created_at).toLocaleString("en-IN")}</td><td>{row.resource_type}<p className="text-xs text-ink-soft">{row.resource_id.slice(0, 8).toUpperCase()}</p></td><td>{row.field_changed}</td><td>{row.change_summary}</td><td className="text-xs text-ink-soft">{row.actor_user_id.slice(0, 8).toUpperCase()}</td></tr>)}</tbody></table>{!error && !rows.length && <p className="p-8 text-center text-ink-soft">No audit events recorded.</p>}</div></section></div>;
}
