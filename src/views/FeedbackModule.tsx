import { useEffect, useMemo, useState } from "react";
import { api, type AdminFeedback, type FeedbackStatus } from "../api/client";

const labels: Record<FeedbackStatus, string> = { submitted: "Needs review", reviewed: "Reviewed", follow_up: "Follow-up needed" };

export function FeedbackModule() {
  const [rows, setRows] = useState<AdminFeedback[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try { setRows(await api.listFeedback()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load feedback"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const filtered = useMemo(() => rows.filter((row) => `${row.parent_name} ${row.baby_name || ""} ${row.service_name} ${row.comment || ""} ${row.caregiver_name || ""}`.toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const review = async (row: AdminFeedback, status: Exclude<FeedbackStatus, "submitted">) => {
    const note = window.prompt(status === "follow_up" ? "What follow-up is needed?" : "Review note (optional)", row.review_note || "");
    if (note === null) return;
    try {
      const updated = await api.reviewFeedback(row.id, { status, review_note: note.trim() || undefined });
      setRows((current) => current.map((item) => item.id === updated.id ? updated : item));
      setMessage(`Feedback marked ${labels[status].toLowerCase()}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update feedback"); }
  };
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Quality loop</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Booking feedback</h1><p className="mt-1 max-w-3xl text-ink-soft">Review parent ratings and route service concerns to the care team.</p></div><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh feedback</button></header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{message && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">{message}</div>}
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Total reviews" value={String(rows.length)} /><Metric label="Needs review" value={String(rows.filter((row) => row.status === "submitted").length)} /><Metric label="Average rating" value={rows.length ? (rows.reduce((sum, row) => sum + row.rating, 0) / rows.length).toFixed(1) : "—"} /></div>
    <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search parent, service or caregiver" className="w-full max-w-sm rounded-xl border border-ink/15 px-4 py-3 text-sm" />{loading ? <p className="p-8 text-center text-ink-soft">Loading feedback...</p> : <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Parent / service</th><th>Rating</th><th>Comment</th><th>Caregiver</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/10">{filtered.map((row) => <tr key={row.id}><td className="py-4"><p className="font-semibold text-ink">{row.parent_name}</p><p className="text-xs text-ink-soft">{row.service_name}{row.baby_name ? ` · ${row.baby_name}` : ""}</p></td><td><span className="font-semibold text-amber-700">{"★".repeat(row.rating)}{"☆".repeat(5 - row.rating)}</span><p className="text-xs text-ink-soft">{row.would_recommend === null ? "Recommendation not answered" : row.would_recommend ? "Would recommend" : "Would not recommend"}</p></td><td className="max-w-[300px] whitespace-normal text-ink-soft">{row.comment || "No comment"}</td><td>{row.caregiver_name || "Not assigned"}</td><td><span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.status === "reviewed" ? "bg-green-100 text-green-800" : row.status === "follow_up" ? "bg-amber-100 text-amber-800" : "bg-blue-soft text-blue"}`}>{labels[row.status]}</span>{row.review_note && <p className="mt-2 max-w-[200px] text-xs text-ink-soft">{row.review_note}</p>}</td><td className="text-ink-soft">{new Date(row.created_at).toLocaleString("en-IN")}</td><td><div className="flex gap-2">{row.status !== "reviewed" && <button onClick={() => void review(row, "reviewed")} className="rounded-lg bg-blue px-3 py-2 text-xs font-semibold text-white">Mark reviewed</button>}{row.status !== "follow_up" && <button onClick={() => void review(row, "follow_up")} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800">Follow up</button>}</div></td></tr>)}</tbody></table>{!filtered.length && <p className="p-8 text-center text-ink-soft">No booking feedback found.</p>}</div>}</section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>; }
