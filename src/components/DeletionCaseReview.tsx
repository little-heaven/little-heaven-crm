import { FormEvent, useEffect, useRef, useState } from "react";
import {
  getDeletionInventory, saveDeletionFollowup, saveDeletionReview,
  type AccountDeletionRequest, type DeletionCaseUpdate, type DeletionFollowup,
  type DeletionFollowupKey, type DeletionInventory, type DeletionPolicy,
  type DeletionReviewPayload, type RetentionCategory, type RetentionDecision,
} from "../api/client";

const labels: Record<RetentionCategory | DeletionFollowupKey, string> = {
  account_and_family: "Account, children and family", care_records: "Care and visit records",
  wellbeing_records: "Wellbeing records", financial_records: "Financial records",
  security_and_audit: "Security, consent and audit", communications_and_providers: "Communications and provider copies",
  backups_and_exports: "Backups and exports", providers: "Third-party providers",
  storage_and_exports: "Stored files, exports and operational notes", backups: "Backup deletion/expiry and restore safeguards",
  customer_communication: "Customer acknowledgement and next steps",
};
type DecisionDraft = { action: "" | RetentionDecision["action"]; reason: string; date_kind: "expiry" | "review"; due_on: string };
type Props = { row: AccountDeletionRequest; policy: DeletionPolicy; onSaved: (update: DeletionCaseUpdate) => void; onClose: () => void };

export function DeletionCaseReview({ row, policy, onSaved, onClose }: Props) {
  const [inventory, setInventory] = useState<DeletionInventory | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verification, setVerification] = useState(row.review_data?.verification_reference || "");
  const [serviceReview, setServiceReview] = useState(row.review_data?.service_resolution_reference || "");
  const [decisions, setDecisions] = useState<Record<RetentionCategory, DecisionDraft>>(() => Object.fromEntries(policy.retention_categories.map(key => {
    const saved = row.review_data?.retention_decisions?.[key];
    return [key, { action: saved?.action || "", reason: saved?.reason || "", date_kind: saved?.date_kind || "review", due_on: saved?.due_on || "" }];
  })) as Record<RetentionCategory, DecisionDraft>);
  const [followups, setFollowups] = useState<Record<DeletionFollowupKey, DeletionFollowup>>(() => Object.fromEntries(policy.followup_categories.map(key => [key, row.followup_data?.[key] || { status: "pending", reference: "" }])) as Record<DeletionFollowupKey, DeletionFollowup>);
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = "mt-1 w-full rounded-xl border border-ink/20 px-3 py-2 text-sm text-ink";

  useEffect(() => {
    let active = true;
    heading.current?.focus();
    heading.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    getDeletionInventory(row.id)
      .then(value => { if (active) setInventory(value); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Unable to load inventory"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [row.id]);

  const save = async (event: FormEvent, kind: "review" | "followup") => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setMessage("");
    try {
      let updated: DeletionCaseUpdate;
      if (kind === "review") {
        const entries = policy.retention_categories.map(key => {
          const draft = decisions[key];
          if (!draft.action) throw new Error(`Choose a proposed action for ${labels[key]}.`);
          const value: RetentionDecision = draft.action === "retain"
            ? { action: draft.action, reason: draft.reason.trim(), date_kind: draft.date_kind, due_on: draft.due_on }
            : { action: draft.action };
          return [key, value];
        });
        const payload: DeletionReviewPayload = { expected_version: row.version, verification_reference: verification.trim(), service_resolution_reference: serviceReview.trim(), retention_decisions: Object.fromEntries(entries) as Record<RetentionCategory, RetentionDecision> };
        updated = await saveDeletionReview(row.id, payload);
      } else {
        const cleaned = Object.fromEntries(policy.followup_categories.map(key => [key, { status: followups[key].status, ...(followups[key].reference?.trim() ? { reference: followups[key].reference?.trim() } : {}) }])) as Record<DeletionFollowupKey, DeletionFollowup>;
        updated = await saveDeletionFollowup(row.id, row.version, cleaned);
      }
      onSaved(updated);
      setMessage(kind === "review" ? "Proposal saved; awaiting an approved retention schedule. No account data was erased." : "Follow-up evidence saved. This does not mark deletion complete.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save case. Close and reopen it to refresh its version.");
    } finally { inFlight.current = false; setBusy(false); }
  };

  return <section aria-labelledby="deletion-case-heading" className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
    <div className="flex items-start justify-between gap-4"><div><h2 ref={heading} tabIndex={-1} id="deletion-case-heading" className="font-display text-2xl font-semibold text-ink">Review deletion case</h2><p className="mt-2 text-sm text-ink-soft">Reference {row.id.slice(0, 8).toUpperCase()} · {row.phone_number} · Version {row.version}</p></div><button disabled={busy} onClick={onClose} className="rounded-xl border border-ink/20 px-3 py-2 text-sm disabled:opacity-50">Close case</button></div>
    <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{policy.disabled_reason} These are review proposals and evidence records.</p>
    <p className="mt-3 text-sm text-ink-soft">Owner: {policy.owner_role}. The technical team handles future database/storage execution; the manager coordinates providers, backups and verification with technical/compliance teams. Use restricted case references; omit OTPs, payment credentials and unnecessary personal details.</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mt-4 rounded-xl bg-blue-soft p-3 text-sm text-blue">{message}</p>}
    <details className="mt-5 rounded-xl border border-ink/10 p-4" open>
      <summary className="cursor-pointer font-semibold text-ink">Read-only data preview</summary>
      {loading ? <p className="mt-3 text-sm">Loading ownership links…</p> : inventory ? <>
        {inventory.blockers.length > 0 && <div className="mt-3 rounded-xl bg-amber-50 p-3"><p className="text-sm font-semibold">Resolve before any future execution</p><ul className="mt-2 list-disc pl-5 text-sm">{inventory.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul></div>}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(inventory.counts).filter(([, count]) => count > 0).map(([table, count]) => <p key={table} className="text-sm text-ink-soft">{table.replaceAll("_", " ")}: <strong className="text-ink">{count}</strong></p>)}</div>
        {inventory.notes?.map(note => <p key={note} className="mt-3 text-xs text-ink-soft">{note}</p>)}
      </> : <p className="mt-3 text-sm text-ink-soft">Preview unavailable. Close and reopen the case to retry.</p>}
    </details>
    <form onSubmit={event => void save(event, "review")} className="mt-6">
      <fieldset disabled={busy || loading || !inventory} className="space-y-4 disabled:opacity-60">
        <legend className="text-lg font-semibold text-ink">Retention proposal</legend>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Account-control verification reference<input required minLength={10} maxLength={255} value={verification} onChange={event => setVerification(event.target.value)} className={field} /></label><label className="text-sm font-medium">Service/finance review reference<input required minLength={10} maxLength={255} value={serviceReview} onChange={event => setServiceReview(event.target.value)} className={field} /></label></div>
        <p className="text-sm text-ink-soft">Every retained category needs a valid reason and a future expiry or review date. Dates use {policy.retention_dates_timezone}. Proposals do not approve the retention schedule.</p>
        {policy.retention_categories.map(key => {
          const draft = decisions[key];
          const change = (patch: Partial<DecisionDraft>) => setDecisions(current => ({ ...current, [key]: { ...current[key], ...patch } }));
          return <div key={key} className="rounded-xl border border-ink/10 p-4"><label className="block text-sm font-semibold">{labels[key]}<select required value={draft.action} onChange={event => change({ action: event.target.value as DecisionDraft["action"] })} className={field}><option value="">Choose proposed action</option><option value="erase_when_approved">Erase eligible data after policy approval</option><option value="retain">Retain with documented reason and date</option></select></label>
            {draft.action === "retain" && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm sm:col-span-2">Retention reason<textarea required minLength={10} maxLength={500} value={draft.reason} onChange={event => change({ reason: event.target.value })} className={field} /></label><label className="text-sm">Date purpose<select value={draft.date_kind} onChange={event => change({ date_kind: event.target.value as "expiry" | "review" })} className={field}><option value="review">Review date</option><option value="expiry">Expiry date</option></select></label><label className="text-sm">Expiry or review date<input required type="date" value={draft.due_on} onChange={event => change({ due_on: event.target.value })} className={field} /></label></div>}
          </div>;
        })}
        <button className="rounded-xl bg-blue px-4 py-3 text-sm font-semibold text-white" type="submit">{busy ? "Saving…" : "Save review proposal"}</button>
      </fieldset>
    </form>
    <form onSubmit={event => void save(event, "followup")} className="mt-8">
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-60"><legend className="text-lg font-semibold text-ink">Provider and backup follow-up</legend>
        <p className="text-sm text-ink-soft">Record provider requests/outcomes, file/export review, backup expiry and restore safeguards, and customer next steps. Evidence recorded here does not trigger a provider request or prove account erasure.</p>
        {policy.followup_categories.map(key => <div key={key} className="rounded-xl border border-ink/10 p-4"><label className="text-sm font-semibold">{labels[key]}<select value={followups[key].status} onChange={event => setFollowups(current => ({ ...current, [key]: { ...current[key], status: event.target.value as DeletionFollowup["status"] } }))} className={field}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="evidence_recorded">Evidence recorded</option><option value="not_applicable">Not applicable — explanation required</option></select></label><label className="mt-3 block text-sm">Evidence reference or explanation<input required={followups[key].status !== "pending"} minLength={10} maxLength={500} value={followups[key].reference || ""} onChange={event => setFollowups(current => ({ ...current, [key]: { ...current[key], reference: event.target.value } }))} className={field} /></label></div>)}
        <button className="rounded-xl bg-blue px-4 py-3 text-sm font-semibold text-white" type="submit">{busy ? "Saving…" : "Save follow-up evidence"}</button>
      </fieldset>
    </form>
    <div className="mt-6 flex flex-wrap gap-3 border-t border-ink/10 pt-5"><button disabled className="rounded-xl border border-ink/20 px-4 py-3 text-sm opacity-50">Execute deletion — disabled</button><button disabled className="rounded-xl border border-ink/20 px-4 py-3 text-sm opacity-50">Mark complete — disabled</button></div>
  </section>;
}
