import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, type StaffLeave } from "../api/client";
import { ScheduleCaregiverProfile } from "./Scheduling";

const formatDate = (value: string) => new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium" });
const formatTime = (value: string) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function CaregiverProfileWithLeave() {
  const { caregiverId } = useParams();
  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!caregiverId) return;
    try { setLeaves(await api.listStaffLeave(caregiverId)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load leave windows"); }
  };
  useEffect(() => { void load(); }, [caregiverId]);
  const add = async () => {
    if (!caregiverId || !start || !end || new Date(end) <= new Date(start)) return;
    try {
      const created = await api.createStaffLeave(caregiverId, { starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString(), reason: reason.trim() || undefined, is_approved: true });
      setLeaves((current) => [...current, created].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
      setStart(""); setEnd(""); setReason(""); setMessage("Approved leave window added.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to add leave"); }
  };
  const remove = async (id: string) => {
    if (!caregiverId) return;
    try { await api.deleteStaffLeave(caregiverId, id); setLeaves((current) => current.filter((leave) => leave.id !== id)); setMessage("Leave window removed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to remove leave"); }
  };
  return <><ScheduleCaregiverProfile /><section className="mt-6 rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Leave and availability</h2><p className="mt-1 text-sm text-ink-soft">Approved leave windows prevent conflicting assignments.</p></div><span className="rounded-full bg-sage/15 px-3 py-1 text-xs font-semibold text-sage">{leaves.length} approved</span></div>{message && <p className="mt-4 rounded-xl bg-blue-soft p-3 text-sm text-blue">{message}</p>}<div className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_1.5fr_auto] md:items-end"><label className="text-sm font-semibold text-ink">Starts<input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 p-3 font-normal" /></label><label className="text-sm font-semibold text-ink">Ends<input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 p-3 font-normal" /></label><label className="text-sm font-semibold text-ink">Reason<input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Annual leave, training…" className="mt-2 w-full rounded-xl border border-ink/15 p-3 font-normal" /></label><button disabled={!start || !end || new Date(end) <= new Date(start)} onClick={() => void add()} className="rounded-xl bg-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">Add leave</button></div>{leaves.length ? <div className="mt-5 space-y-2">{leaves.map((leave) => <div key={leave.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 bg-cream/50 p-3 text-sm"><div><p className="font-semibold text-ink">{formatDate(leave.starts_at)} · {formatTime(leave.starts_at)} – {formatDate(leave.ends_at)} · {formatTime(leave.ends_at)}</p>{leave.reason && <p className="mt-1 text-ink-soft">{leave.reason}</p>}</div><button onClick={() => void remove(leave.id)} className="text-xs font-semibold text-rose-600">Remove</button></div>)}</div> : <p className="mt-5 rounded-xl bg-cream p-4 text-sm text-ink-soft">No approved leave windows.</p>}</section></>;
}
