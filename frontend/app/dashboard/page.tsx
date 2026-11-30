'use client';

import { useCallback, useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import StatusBadge from '@/components/StatusBadge';
import { api, errorMessage } from '@/lib/api';
import type { Booking, BookingStatus } from '@/lib/types';

const PAGE_SIZE = 10;
const field = 'rounded-md border border-slate-300 px-2 py-1.5 text-sm';

export default function DashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Booking | null>(null);
  const [draft, setDraft] = useState({ date: '', heure_debut: '', heure_fin: '', purpose: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
      if (filters.status) params.status = filters.status;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const res = await api.get<Booking[]>('/bookings', { params });
      setBookings(res.data);
      setTotal(Number(res.headers['x-total-count'] ?? res.data.length));
      setError('');
    } catch {
      setError('Impossible de charger vos réservations');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(id: number) {
    if (!window.confirm('Annuler cette réservation ?')) return;
    try {
      await api.delete(`/bookings/${id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Impossible d'annuler cette réservation"));
    }
  }

  function startEdit(b: Booking) {
    setEditing(b);
    setDraft({ date: b.date, heure_debut: b.heure_debut, heure_fin: b.heure_fin, purpose: b.purpose ?? '' });
  }

  async function saveEdit() {
    if (!editing) return;
    try {
      await api.put(`/bookings/${editing.id}`, draft);
      setEditing(null);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Modification impossible'));
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canAct = (s: BookingStatus) => s === 'pending' || s === 'approved';

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-bold text-slate-900">Historique de mes réservations</h1>
        <p className="mt-1 text-sm text-slate-500">
          {total} réservation{total > 1 ? 's' : ''}
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <label className="text-xs text-slate-500">
            Statut
            <select className={`${field} mt-1 block`} value={filters.status}
              onChange={(e) => { setPage(1); setFilters({ ...filters, status: e.target.value }); }}>
              <option value="">Tous</option>
              <option value="pending">En attente</option>
              <option value="approved">Validées</option>
              <option value="rejected">Refusées</option>
              <option value="cancelled">Annulées</option>
            </select>
          </label>
          <label className="text-xs text-slate-500">
            Du
            <input type="date" className={`${field} mt-1 block`} value={filters.from}
              onChange={(e) => { setPage(1); setFilters({ ...filters, from: e.target.value }); }} />
          </label>
          <label className="text-xs text-slate-500">
            Au
            <input type="date" className={`${field} mt-1 block`} value={filters.to}
              onChange={(e) => { setPage(1); setFilters({ ...filters, to: e.target.value }); }} />
          </label>
        </div>

        {loading && <p className="mt-6 text-sm text-slate-500">Chargement…</p>}
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        {!loading && bookings.length === 0 && (
          <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Aucune réservation ne correspond.
          </div>
        )}

        {bookings.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Salle</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Horaire</th>
                  <th className="px-4 py-3 font-medium">Motif</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) =>
                  editing?.id === b.id ? (
                    <tr key={b.id} className="bg-indigo-50/40">
                      <td className="px-4 py-3 font-medium text-slate-900">{b.room_name}</td>
                      <td className="px-2 py-2">
                        <input type="date" className={field} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                      </td>
                      <td className="px-2 py-2">
                        <input type="time" className={field} value={draft.heure_debut} onChange={(e) => setDraft({ ...draft, heure_debut: e.target.value })} />
                        {' – '}
                        <input type="time" className={field} value={draft.heure_fin} onChange={(e) => setDraft({ ...draft, heure_fin: e.target.value })} />
                      </td>
                      <td className="px-2 py-2">
                        <input className={field} value={draft.purpose} maxLength={200} onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} />
                      </td>
                      <td />
                      <td className="space-x-2 px-4 py-3 text-right">
                        <button onClick={saveEdit} className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white">Enregistrer</button>
                        <button onClick={() => setEditing(null)} className="rounded-md border border-slate-300 px-3 py-1 text-xs">Annuler</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{b.room_name}</td>
                      <td className="px-4 py-3 text-slate-600">{b.date}</td>
                      <td className="px-4 py-3 text-slate-600">{b.heure_debut} – {b.heure_fin}</td>
                      <td className="px-4 py-3 text-slate-600">{b.purpose || '—'}</td>
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      <td className="space-x-2 px-4 py-3 text-right">
                        {canAct(b.status) && (
                          <>
                            <button onClick={() => startEdit(b)} className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">Modifier</button>
                            <button onClick={() => cancel(b.id)} className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Annuler</button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40">Précédent</button>
            <span>Page {page} / {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40">Suivant</button>
          </div>
        )}
      </main>
    </>
  );
}
