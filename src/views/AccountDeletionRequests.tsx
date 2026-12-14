import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  getDeletionPolicy, listAccountDeletionRequests, recordExternalDeletion, reviewAccountDeletionRequest,
  type AccountDeletionRequest, type DeletionCaseUpdate, type DeletionPolicy,
} from '../api/client';
import { DeletionCaseReview } from '../components/DeletionCaseReview';

export function AccountDeletionRequests() {
  const [rows, setRows] = useState<AccountDeletionRequest[]>([]);
  const [policy, setPolicy] = useState<DeletionPolicy | null>(null);
  const [selected, setSelected] = useState<AccountDeletionRequest | null>(null);
  const [phone, setPhone] = useState('');
  const [verification, setVerification] = useState('');
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  async function load() {
    setLoading(true); setError('');
    try {
      const [cases, metadata] = await Promise.all([listAccountDeletionRequests(), getDeletionPolicy()]);
      setRows(cases); setPolicy(metadata);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load requests'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  function mergeCase(update: DeletionCaseUpdate) {
    setRows(current => current.map(row => row.id === update.id ? { ...row, ...update } : row));
    setSelected(current => current?.id === update.id ? { ...current, ...update } : current);
  }
  async function review(id: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(id); setError('');
    try {
      const updated = await reviewAccountDeletionRequest(id);
      mergeCase(updated);
      const current = rows.find(row => row.id === id);
      if (current) setSelected({ ...current, ...updated });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update request'); }
    finally { inFlight.current = false; setBusy(null); }
  }
  async function recordExternal(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true; setBusy('external'); setError(''); setMessage('');
    try {
      await recordExternalDeletion(phone.trim(), verification.trim());
      setPhone(''); setVerification(''); await load();
      setMessage('Verified external request recorded or linked to the existing case. No account data was erased.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to record external request'); }
    finally { inFlight.current = false; setBusy(null); }
  }
  return <section className="space-y-6">
    <div><p className="text-sm font-semibold uppercase tracking-widest text-rose">Privacy operations</p><h1 className="mt-2 text-3xl font-semibold text-ink">Account deletion requests</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">Review ownership, services and proposed retention; track provider and backup evidence. The Operations/Admin Manager coordinates fulfillment with the technical and compliance teams.</p></div>
    {policy && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{policy.disabled_reason}</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-blue-soft p-4 text-sm text-blue">{message}</p>}
    {selected && policy && <DeletionCaseReview key={selected.id} row={selected} policy={policy} onSaved={mergeCase} onClose={() => setSelected(null)} />}
    <button onClick={() => { setSelected(null); void load(); }} disabled={loading || busy !== null} className="rounded-xl border border-ink/20 px-4 py-3">Refresh requests</button>
    <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white p-5">
      {loading ? <p>Loading requests…</p> : !rows.length ? <p className="text-ink-soft">No account deletion requests.</p> : <table className="w-full text-left text-sm"><thead><tr className="border-b border-ink/10"><th className="p-3">Reference</th><th className="p-3">Registered contact</th><th className="p-3">Requested</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-b border-ink/10">
        <td className="p-3 font-mono">{row.id.slice(0, 8).toUpperCase()}</td><td className="p-3">{row.phone_number}<br />{row.email || 'No email on file'}</td><td className="p-3">{new Date(row.requested_at).toLocaleString('en-IN')}<br />{row.source === 'external_support' ? 'External support' : 'In app'}</td><td className="p-3">{row.status === 'awaiting_policy_approval' ? 'Awaiting policy approval' : row.status === 'reviewing' ? 'Under review' : 'Requested'}</td>
        <td className="p-3"><button disabled={busy !== null || !policy} onClick={() => void review(row.id)} className="rounded-lg bg-blue px-3 py-2 text-white disabled:opacity-50">{busy === row.id ? 'Opening…' : row.status === 'requested' ? 'Start review' : 'Review case'}</button></td>
      </tr>)}</tbody></table>}
    </div>
    <details className="rounded-2xl border border-ink/10 bg-white p-5"><summary className="cursor-pointer font-semibold">Record a verified external request</summary><p className="mt-3 text-sm text-ink-soft">Use this after an actual support request and account-control verification. Use the restricted evidence reference without OTPs or identity-document images. This creates a review case; it does not contact the customer or delete data.</p><form onSubmit={event => void recordExternal(event)} className="mt-4"><fieldset disabled={busy !== null || loading || !policy} className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Verified registered mobile number<input required type="tel" pattern="\+[1-9][0-9]{7,14}" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+91…" className="mt-1 w-full rounded-xl border border-ink/20 px-3 py-2" /></label><label className="text-sm">Request and verification evidence reference<input required minLength={10} maxLength={255} value={verification} onChange={event => setVerification(event.target.value)} className="mt-1 w-full rounded-xl border border-ink/20 px-3 py-2" /></label><label className="flex items-start gap-3 text-sm sm:col-span-2"><input required type="checkbox" className="mt-1" />I verified receipt of this request and control of the specified parent account.</label><button type="submit" className="justify-self-start rounded-xl bg-blue px-4 py-3 text-sm font-semibold text-white">{busy === 'external' ? 'Saving…' : 'Record verified request'}</button></fieldset></form></details>
  </section>;
}
