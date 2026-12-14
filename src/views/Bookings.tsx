import { useEffect, useState } from "react";
import { api, type AdminBooking, type Caregiver } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { DailyCareReview } from "../components/DailyCareReview";

const STATUS_TONE = { held: "neutral", confirmed: "info", assigned: "positive", in_progress: "attention", completed: "positive", cancelled: "critical" } as const;

export function Bookings() {
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [reassigning, setReassigning] = useState<Record<string, boolean>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => { try { const [bookingRows, caregiverRows] = await Promise.all([api.listBookings(), api.listCaregivers()]); setBookings(bookingRows); setCaregivers(caregiverRows); setError(null); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load bookings"); } };
  useEffect(() => { void load(); }, []);
  const assign = async (booking: AdminBooking) => {
    const staffId = selected[booking.id] || booking.preferred_caregiver_id;
    if (!staffId) return;
    const changedFromPreference = Boolean(booking.preferred_caregiver_id && staffId !== booking.preferred_caregiver_id);
    const reason = (reasons[booking.id] || "").trim();
    if (changedFromPreference && reason.length < 10) { setError("Please explain why the parent's requested caregiver cannot be assigned."); return; }
    setBusy(booking.id); setError(null);
    try { await api.assignCaregiver(booking.id, staffId, changedFromPreference ? reason : undefined); await load(); setReassigning(current => ({...current,[booking.id]:false})); setSelected(current => ({...current,[booking.id]:""})); }
    catch (reasonValue) { setError(reasonValue instanceof Error ? reasonValue.message : "Assignment failed"); }
    finally { setBusy(null); }
  };
  return <div className="space-y-6">
    <div><h1 className="font-display text-2xl font-semibold text-ink">Booking assignments</h1><p className="mt-1 text-ink-soft">Assign verified care professionals to confirmed family visits.</p></div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="overflow-x-auto rounded-xl2 border border-ink/10 bg-white shadow-soft"><table className="w-full min-w-[980px] text-left text-sm"><thead className="border-b border-ink/10 bg-cream/60 text-ink-soft"><tr><th className="px-5 py-3 font-medium">Booking</th><th className="px-5 py-3 font-medium">Family</th><th className="px-5 py-3 font-medium">Service & schedule</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Caregiver assignment</th></tr></thead><tbody className="divide-y divide-ink/10">
      {bookings.map(booking => { const chosen = selected[booking.id] || booking.preferred_caregiver_id || ""; const changed = Boolean(booking.preferred_caregiver_id && chosen && chosen !== booking.preferred_caregiver_id); return <tr key={booking.id}>
        <td className="px-5 py-4 font-mono text-xs text-ink-soft">LH-{booking.id.slice(0,8).toUpperCase()}<div className="mt-1 font-sans text-xs">{new Intl.NumberFormat("en-IN",{style:"currency",currency:booking.currency,maximumFractionDigits:0}).format(booking.amount_due)}</div></td>
        <td className="px-5 py-4"><div className="font-medium text-ink">{booking.parent_name}</div><div className="text-xs text-ink-soft">{booking.baby_name || "Family booking"} · {booking.parent_phone}</div></td>
        <td className="px-5 py-4"><div className="font-medium text-ink">{booking.service_name}</div><div className="text-xs text-ink-soft">{new Date(booking.scheduled_start).toLocaleString("en-IN")}</div></td>
        <td className="px-5 py-4"><StatusBadge label={booking.status.replace(/_/g," ")} tone={STATUS_TONE[booking.status as keyof typeof STATUS_TONE] || "neutral"}/><DailyCareReview bookingId={booking.id} onUpdated={load}/></td>
        <td className="px-5 py-4">{booking.caregiver_name && !reassigning[booking.id] ? <div><div className="font-medium text-ink">{booking.caregiver_name}</div><div className="text-xs text-emerald-700">Assignment saved</div>{booking.status === "assigned" && <button onClick={() => setReassigning(current => ({...current,[booking.id]:true}))} className="mt-2 rounded-lg border border-blue/30 px-3 py-2 text-xs font-semibold text-blue">Change caregiver</button>}</div> : <div><div className="mb-2 text-xs text-ink-soft">{booking.preferred_caregiver_name ? <>Parent preference: <span className="font-medium text-ink">{booking.preferred_caregiver_name}</span> · awaiting admin approval</> : "No caregiver preference"}</div><div className="flex gap-2"><select value={chosen} onChange={event=>setSelected(current=>({...current,[booking.id]:event.target.value}))} className="min-w-48 rounded-lg border border-ink/20 bg-white px-3 py-2"><option value="">Select caregiver</option>{caregivers.map(caregiver=><option key={caregiver.id} value={caregiver.id}>{caregiver.display_name}{caregiver.qualification_category ? ` · ${caregiver.qualification_category}`:""}</option>)}</select><button disabled={!chosen || busy===booking.id || chosen===booking.caregiver_id || !["confirmed","assigned"].includes(booking.status) || (changed && (reasons[booking.id] || "").trim().length < 10)} onClick={()=>void assign(booking)} className="rounded-lg bg-blue px-4 py-2 font-medium text-white disabled:opacity-40">{busy===booking.id?"Assigning…":booking.caregiver_id?"Reassign":booking.preferred_caregiver_id && chosen===booking.preferred_caregiver_id?"Approve":"Assign"}</button>{reassigning[booking.id] && <button disabled={busy === booking.id} onClick={() => setReassigning(current => ({...current,[booking.id]:false}))} className="text-xs font-semibold text-ink-soft">Cancel</button>}</div>{changed && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3"><label className="text-xs font-semibold text-amber-900">Reason for changing the parent’s requested caregiver</label><textarea value={reasons[booking.id] || ""} onChange={event=>setReasons(current=>({...current,[booking.id]:event.target.value}))} rows={2} minLength={10} maxLength={500} placeholder="Example: The requested caregiver is on approved leave for these dates." className="mt-2 w-full resize-none rounded-lg border border-amber-200 bg-white p-2 text-sm"/><p className="mt-1 text-xs text-amber-800">This reason and an apology will be included in the parent email.</p></div>}</div>}</td>
      </tr>;})}
      {!bookings.length && !error && <tr><td colSpan={5} className="px-6 py-10 text-center text-ink-soft">No bookings awaiting review.</td></tr>}
    </tbody></table></div>
  </div>;
}
