'use client';

import { FormEvent, useState } from 'react';
import Icon from '@/components/Icon';
import { api, currentUser, errorMessage } from '@/lib/api';
import type { Booking } from '@/lib/types';

export interface Draft {
  roomId: number | '';
  date: string;
  start: string;
  end: string;
  purpose: string;
  recurrenceCount: number;
}

interface Props {
  draft: Draft;
  setDraft: (d: Draft) => void;
  onBooked: (booking: Booking, count?: number) => void;
  onError: (message: string) => void;
}

export default function BookingForm({ draft, setDraft, onBooked, onError }: Props) {
  const [loading, setLoading] = useState(false);
  const canRepeat = ['staff', 'admin'].includes(currentUser()?.role || '');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (draft.roomId === '') return;
    setLoading(true);
    try {
      const body = {
        room_id: draft.roomId, date: draft.date, heure_debut: draft.start,
        heure_fin: draft.end, purpose: draft.purpose,
      };
      if (canRepeat && draft.recurrenceCount > 1) {
        const { data } = await api.post<{ bookings: Booking[] }>('/bookings/recurring',
          { ...body, occurrences: draft.recurrenceCount });
        onBooked(data.bookings[0], data.bookings.length);
      } else {
        const { data } = await api.post<Booking>('/bookings', body);
        onBooked(data);
      }
      setDraft({ ...draft, start: '', end: '', purpose: '', recurrenceCount: 1 });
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
          <label htmlFor="booking-start" className="label">Début</label>
          <input id="booking-start" type="time" required className="input" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
        </div>
        <div>
          <label htmlFor="booking-end" className="label">Fin</label>
          <input id="booking-end" type="time" required className="input" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
        </div>
      </div>
      <div>
        <label htmlFor="booking-purpose" className="label">Motif (optionnel)</label>
        <input id="booking-purpose" type="text" maxLength={200} className="input" placeholder="TP, réunion, soutenance…" value={draft.purpose}
          onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} />
      </div>
      {canRepeat && (
        <div>
          <label className="label" htmlFor="recurrence-count">Répéter chaque semaine</label>
          <select id="recurrence-count" className="input" value={draft.recurrenceCount}
            onChange={e => setDraft({ ...draft, recurrenceCount: Number(e.target.value) })}>
            <option value={1}>Une seule réservation</option>
            {[2, 3, 4, 6, 8, 12].map(count =>
              <option value={count} key={count}>{count} semaines</option>)}
          </select>
          {draft.recurrenceCount > 1 && <p className="muted mt-1 text-xs">
            La série entière sera créée uniquement si chaque créneau est disponible.
          </p>}
        </div>
      )}
      <button type="submit" disabled={loading || !draft.date || !draft.start || !draft.end} className="btn btn-primary w-full !py-3">
        {loading ? 'Réservation…' : <><Icon name="check" size={16} /> Réserver ce créneau</>}
      </button>
    </form>
  );
}
