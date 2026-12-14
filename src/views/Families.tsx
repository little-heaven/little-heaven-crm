import { useEffect, useState } from "react";
import { api, type AdminFamily } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";

export function Families() {
  const [rows, setRows] = useState<AdminFamily[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.listFamilies().then(setRows).catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load families")); }, []);
  return <div className="space-y-6">
    <div><h1 className="font-display text-2xl font-semibold text-ink">Families</h1><p className="mt-1 text-ink-soft">Registered parent accounts, children, plans and consent status.</p></div>
    {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <div className="overflow-x-auto rounded-xl2 border border-ink/10 bg-white shadow-soft"><table className="w-full text-left text-sm"><thead className="border-b border-ink/10 bg-cream/60 text-ink-soft"><tr><th className="px-5 py-3">Parent</th><th className="px-5 py-3">Contact</th><th className="px-5 py-3">Babies</th><th className="px-5 py-3">Latest plan</th><th className="px-5 py-3">Profile</th><th className="px-5 py-3">Consent</th><th className="px-5 py-3">Joined</th></tr></thead><tbody className="divide-y divide-ink/10">{rows.map(row => <tr key={row.id}><td className="px-5 py-4 font-medium text-ink">{row.display_name}</td><td className="px-5 py-4 text-ink-soft"><div>{row.phone_number}</div><div className="text-xs">{row.email || "No email"}</div></td><td className="px-5 py-4 text-ink-soft">{row.baby_count}</td><td className="px-5 py-4 text-ink-soft">{row.latest_plan || "No booking yet"}</td><td className="px-5 py-4"><StatusBadge label={row.profile_completed ? "Complete" : "Incomplete"} tone={row.profile_completed ? "positive" : "attention"}/></td><td className="px-5 py-4"><StatusBadge label={row.consent_status} tone={row.consent_status === "Accepted" ? "positive" : "attention"}/></td><td className="px-5 py-4 text-ink-soft">{new Date(row.created_at).toLocaleDateString("en-IN")}</td></tr>)}</tbody></table>{!rows.length && !error && <p className="p-8 text-center text-ink-soft">No family records found.</p>}</div>
  </div>;
}
