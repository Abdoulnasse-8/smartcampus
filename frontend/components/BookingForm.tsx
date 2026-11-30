'use client';

import { FormEvent, useState } from 'react';
import Icon from '@/components/Icon';
import { api, errorMessage } from '@/lib/api';
import type { Booking } from '@/lib/types';

export interface Draft { roomId: number | ''; date: string; start: string; end: string; purpose: string }

interface Props {
  draft: Draft;
  setDraft: (d: Draft) => void;
  onBooked: (booking: Booking) => void;
  onError: (message: string) => void;
}

export default function BookingForm({ draft, setDraft, onBooked, onError }: Props) {
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (draft.roomId === '') return;
    setLoading(true);
    try {
      const { data } = await api.post<Booking>('/bookings', {
        room_id: draft.roomId, date: draft.date, heure_debut: draft.start, heure_fin: draft.end, purpose: draft.purpose,
      });
      onBooked(data);
      setDraft({ ...draft, start: '', end: '', purpose: '' });
    } catch (err) {
      onError(errorMessage(err, 'Erreur lors de la réservation'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Début</label>
          <input type="time" required className="input" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
        </div>
        <div>
          <label className="label">Fin</label>
          <input type="time" required className="input" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label">Motif (optionnel)</label>
        <input type="text" maxLength={200} className="input" placeholder="TP, réunion, soutenance…" value={draft.purpose}
          onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} />
      </div>
      <button type="submit" disabled={loading || !draft.date || !draft.start || !draft.end} className="btn btn-primary w-full !py-3">
        {loading ? 'Réservation…' : <><Icon name="check" size={16} /> Réserver ce créneau</>}
      </button>
    </form>
  );
}
