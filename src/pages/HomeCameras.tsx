import { useEffect, useRef, useState } from 'react';
import { api, type AdminHomeCamera } from '../api/client';

export function HomeCameras() {
  const [rows, setRows] = useState<AdminHomeCamera[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<AdminHomeCamera | null>(null);
  const pending = useRef(false);
  async function load() {
    setBusy(true); setError('');
    try { setRows(await api.listHomeCameras()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Camera details could not be loaded.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  async function suspend() {
    if (!selected || pending.current) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await api.suspendHomeCamera(selected.id);
      setSelected(null); setNotice('Connector revoked and viewing ended. The parent must pair again before resuming.');
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Access could not be revoked. Retry.'); }
    finally { pending.current = false; setBusy(false); }
  }
  return <section className="space-y-6">
    <div><p className="text-sm font-semibold uppercase tracking-widest text-rose">Home camera operations</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink">Home cameras</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">Check connector health and revoke access when required. Only the owning parent can open live video and audio.</p></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-blue-soft p-4 text-blue">{notice}</p>}
    <button disabled={busy} onClick={() => void load()} className="rounded-xl border border-ink/20 px-4 py-3 disabled:opacity-50">Refresh cameras</button>
    {selected && <div role="alertdialog" aria-label="Revoke camera access" className="rounded-2xl border border-red-200 bg-white p-5">
      <h2 className="font-semibold">Revoke access to {selected.label}?</h2><p className="my-3 text-sm text-ink-soft">This ends active viewing and disconnects the connector. Resuming requires the parent to pair it again.</p>
      <button disabled={busy} onClick={() => void suspend()} className="mr-3 rounded-xl bg-red-700 px-4 py-3 text-white">Revoke access</button>
      <button disabled={busy} onClick={() => setSelected(null)} className="rounded-xl border border-ink/20 px-4 py-3">Keep access</button></div>}
    <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white p-5">
      {busy ? <p>Loading camera status...</p> : rows.length === 0 ? <p className="text-ink-soft">No enrolled home cameras.</p> : <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-ink/10">{['Parent', 'Camera', 'Status', 'Last connector contact', 'Action'].map(title => <th key={title} className="p-3">{title}</th>)}</tr></thead>
        <tbody>{rows.map(camera => <tr key={camera.id} className="border-b border-ink/10">
          <td className="p-3">{camera.parent_name}</td><td className="p-3">{camera.label}{camera.source_kind === 'synthetic' && <strong className="mt-2 block text-rose">TEST SOURCE</strong>}</td>
          <td className="p-3">{camera.status.replaceAll('_', ' ')}</td><td className="p-3">{camera.last_seen_at ? new Date(camera.last_seen_at).toLocaleString('en-IN') : 'Not connected'}</td>
          <td className="p-3"><button disabled={!camera.paired && !camera.enabled} onClick={() => { setNotice(''); setSelected(camera); }} className="rounded-lg border border-red-200 px-3 py-2 text-red-700 disabled:opacity-50">Revoke connector</button></td>
        </tr>)}</tbody></table>}
    </div>
  </section>;
}
