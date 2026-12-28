'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import StatusBadge from '@/components/StatusBadge';
import { api, currentUser, errorMessage } from '@/lib/api';
import { roomGradient } from '@/lib/design';
import type { Booking } from '@/lib/types';

const TABS = [
  { v: 'pending', l: 'En attente' }, { v: 'approved', l: 'Validées' },
  { v: 'rejected', l: 'Refusées' }, { v: 'cancelled', l: 'Annulées' },
];

export default function AdminBookingsPage() {
  const toast = useToast();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [status, setStatus] = useState('pending');
  const [exporting, setExporting] = useState(false);

  async function exportBookings() {
    setExporting(true);
    try {
      const { data } = await api.get<Blob>('/bookings/export.csv', { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(data);
      link.download = 'reservations.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      toast.push('error', 'Export CSV impossible');
    } finally {
      setExporting(false);
    }
  }
  const [bookings, setBookings] = useState<Booking[] | null>(null);

  const load = useCallback(async () => {
    setBookings(null);
    try {
      const { data } = await api.get<Booking[]>('/bookings', { params: { all: 1, status, limit: 100 } });
      setBookings(data);
    } catch (err) { setBookings([]); toast.push('error', errorMessage(err, 'Chargement impossible')); }
  }, [status, toast]);

  useEffect(() => {
    const ok = currentUser()?.role === 'admin';
    setAllowed(ok);
    if (ok) load();
  }, [load]);

  async function decide(id: number, decision: 'approved' | 'rejected') {
    try {
      await api.patch(`/bookings/${id}/status`, { status: decision });
      toast.push('success', decision === 'approved' ? 'Réservation validée' : 'Réservation refusée');
      load();
    } catch (err) { toast.push('error', errorMessage(err, 'Action impossible')); }
  }

  if (allowed === false) {
    return <AppShell title="Accès refusé"><p className="card p-8 text-center text-sm text-rose-600">Cette page est réservée aux administrateurs.</p></AppShell>;
  }

  return (
    <AppShell title="Validation des réservations" subtitle="Validez ou refusez les demandes sur les salles sensibles">
      {allowed && (
        <button className="btn mb-5" disabled={exporting} onClick={exportBookings}>
          {exporting ? 'Export en cours…' : 'Exporter toutes les réservations (CSV)'}
        </button>
      )}
      <div className="segmented mb-5" aria-label="Filtrer les réservations">
        {TABS.map((t) => (
          <button key={t.v} aria-pressed={status === t.v} onClick={() => setStatus(t.v)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${status === t.v ? 'bg-[var(--surface)] shadow' : 'muted'}`}>{t.l}</button>
        ))}
      </div>
      <div className="card animate-fade-up overflow-x-auto p-0">
        {bookings === null ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : bookings.length === 0 ? (
          <div className="muted p-12 text-center text-sm"><Icon name="check" size={30} className="mx-auto mb-3 opacity-50" />Aucune réservation dans cette catégorie.</div>
        ) : (
          <table className="workspace-table">
            <thead className="muted text-xs uppercase tracking-wider">
              <tr><th className="px-4 py-3 font-semibold">Utilisateur</th><th className="px-4 py-3 font-semibold">Salle</th><th className="px-4 py-3 font-semibold">Créneau</th><th className="px-4 py-3 font-semibold">Motif</th><th className="px-4 py-3 font-semibold">Statut</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {[...bookings].sort((a, b) => status === 'pending' ? Number(b.user_role === 'staff') - Number(a.user_role === 'staff') : 0).map((b) => (
                <tr key={b.id} className="hairline border-t transition hover:bg-[var(--surface-2)]">
                  <td data-label="Utilisateur" className="muted px-4 py-3">{b.user_email}{b.user_role === "staff" && <span className="chip ml-2">Personnel · priorité d’examen</span>}</td>
                  <td data-label="Salle" className="px-4 py-3"><span className="flex items-center gap-2.5 font-bold"><span className="h-6 w-1.5 rounded-full" style={{ background: roomGradient(b.room_name) }} />{b.room_name}</span></td>
                  <td data-label="Créneau" className="px-4 py-3 tabular-nums">{b.date} · {b.heure_debut}–{b.heure_fin}</td>
                  <td data-label="Motif" className="muted px-4 py-3">{b.purpose || '—'}</td>
                  <td data-label="Statut" className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  <td data-label="Actions" className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                    {b.status === 'pending' && (<>
                      <button onClick={() => decide(b.id, 'approved')} className="btn btn-sm btn-primary"><Icon name="check" size={13} /> Valider</button>
                      <button onClick={() => decide(b.id, 'rejected')} className="btn btn-sm btn-danger">Refuser</button>
                    </>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
