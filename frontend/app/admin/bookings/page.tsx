'use client';

import { useCallback, useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import StatusBadge from '@/components/StatusBadge';
import { api, currentUser, errorMessage } from '@/lib/api';
import type { Booking } from '@/lib/types';

export default function AdminBookingsPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [status, setStatus] = useState('pending');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Booking[]>('/bookings', { params: { all: 1, status, limit: 100 } });
      setBookings(data);
      setError('');
    } catch (err) {
      setError(errorMessage(err, 'Chargement impossible'));
    }
  }, [status]);

  useEffect(() => {
    const ok = currentUser()?.role === 'admin';
    setAllowed(ok);
    if (ok) load();
  }, [load]);

  async function decide(id: number, decision: 'approved' | 'rejected') {
    try {
      await api.patch(`/bookings/${id}/status`, { status: decision });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Action impossible'));
    }
  }

  if (allowed === false) {
    return (
      <>
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 text-sm text-red-600">Accès réservé aux administrateurs.</main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-bold text-slate-900">Validation des réservations</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)}
          className="mt-3 rounded-md border border-slate-300 px-2 py-1.5 text-sm">
          <option value="pending">En attente</option>
          <option value="approved">Validées</option>
          <option value="rejected">Refusées</option>
          <option value="cancelled">Annulées</option>
        </select>
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Utilisateur</th>
                <th className="px-4 py-3 font-medium">Salle</th>
                <th className="px-4 py-3 font-medium">Créneau</th>
                <th className="px-4 py-3 font-medium">Motif</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Rien à afficher.</td></tr>
              )}
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 text-slate-600">{b.user_email}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{b.room_name}</td>
                  <td className="px-4 py-3 text-slate-600">{b.date} {b.heure_debut}–{b.heure_fin}</td>
                  <td className="px-4 py-3 text-slate-600">{b.purpose || '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  <td className="space-x-2 px-4 py-3 text-right">
                    {b.status === 'pending' && (
                      <>
                        <button onClick={() => decide(b.id, 'approved')} className="rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white">Valider</button>
                        <button onClick={() => decide(b.id, 'rejected')} className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600">Refuser</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
