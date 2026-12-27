'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import AppShell from '@/components/AppShell';
import BookingForm, { Draft } from '@/components/BookingForm';
import { SectionHeading } from '@/components/PageElements';
import Confetti from '@/components/Confetti';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import RoomCard from '@/components/RoomCard';
import RoomTimeline from '@/components/RoomTimeline';
import { api, errorMessage } from '@/lib/api';
import { fmtDateLong, isoDate, roomGradient } from '@/lib/design';
import type { Room } from '@/lib/types';

const today = () => isoDate(new Date());

export default function RoomsPage() {
  const toast = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ date: '', heure_debut: '', heure_fin: '', capacity: '', building: '' });
  const [available, setAvailable] = useState<Set<number> | null>(null);
  const [searching, setSearching] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    roomId: '', date: today(), start: '', end: '', purpose: '', recurrenceCount: 1,
  });
  const [burst, setBurst] = useState(0);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api.get<Room[]>('/rooms')
      .then(({ data }) => { setRooms(data); if (data[0]) setDraft((d) => ({ ...d, roomId: data[0].id })); })
      .catch(() => setError('Impossible de charger les salles'))
      .finally(() => setLoading(false));
  }, []);

  const buildings = useMemo(() => Array.from(new Set(rooms.map((r) => r.building).filter(Boolean))) as string[], [rooms]);
  const selected = rooms.find((r) => r.id === draft.roomId);
  const shown = available ? rooms.filter((r) => available.has(r.id)) : rooms;

  async function search(e: FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const { data } = await api.get<Room[]>('/rooms/available', { params });
      setAvailable(new Set(data.map((r) => r.id)));
      toast.push('info', data.length ? `${data.length} salle${data.length > 1 ? 's' : ''} disponible${data.length > 1 ? 's' : ''}` : 'Aucune salle libre sur ce créneau');
      if (filters.date) setDraft((d) => ({ ...d, date: filters.date, start: filters.heure_debut || d.start, end: filters.heure_fin || d.end }));
    } catch (err) {
      setAvailable(null);
      toast.push('error', errorMessage(err, 'Recherche impossible'));
    } finally {
      setSearching(false);
    }
  }

  return (
    <AppShell title="Salles" subtitle="Trouvez une salle libre et réservez votre créneau en un clic">
      <Confetti burst={burst} />

      <form onSubmit={search} className="filter-panel animate-fade-up grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <div className="lg:col-span-1"><label htmlFor="room-date" className="label">Date</label>
          <input id="room-date" type="date" required className="input" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} /></div>
        <div><label htmlFor="room-start" className="label">De</label>
          <input id="room-start" type="time" required className="input" value={filters.heure_debut} onChange={(e) => setFilters({ ...filters, heure_debut: e.target.value })} /></div>
        <div><label htmlFor="room-end" className="label">À</label>
          <input id="room-end" type="time" required className="input" value={filters.heure_fin} onChange={(e) => setFilters({ ...filters, heure_fin: e.target.value })} /></div>
        <div><label htmlFor="room-capacity" className="label">Capacité min.</label>
          <input id="room-capacity" type="number" min={0} className="input" placeholder="ex. 30" value={filters.capacity} onChange={(e) => setFilters({ ...filters, capacity: e.target.value })} /></div>
        <div><label htmlFor="room-building" className="label">Bâtiment</label>
          <select id="room-building" className="input" value={filters.building} onChange={(e) => setFilters({ ...filters, building: e.target.value })}>
            <option value="">Tous</option>
            {buildings.map((b) => <option key={b}>{b}</option>)}
          </select></div>
        <div className="flex items-end gap-2">
          <button type="submit" disabled={searching} className="btn btn-primary flex-1"><Icon name="search" size={15} /> {searching ? 'Recherche…' : 'Chercher'}</button>
          {available && <button type="button" className="btn" onClick={() => setAvailable(null)} aria-label="Réinitialiser"><Icon name="x" size={15} /></button>}
        </div>
      </form>

      {error && <p className="mt-4 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-600">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_24rem]">
        <section>
          <SectionHeading title="Les espaces du campus" description={loading ? 'Recherche des salles…' : `${shown.length} salle${shown.length > 1 ? 's' : ''}${available ? ' pour votre créneau' : ' à découvrir'}`} />
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-36" />)}</div>
          ) : shown.length === 0 ? (
            <div className="card muted p-10 text-center text-sm">
              <Icon name="door" size={32} className="mx-auto mb-3 opacity-50" />
              Aucune salle libre sur ce créneau. Essayez un autre horaire.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((r, i) => (
                <RoomCard key={r.id} room={r} index={i} free={Boolean(available)} selected={r.id === draft.roomId}
                  onSelect={() => setDraft({ ...draft, roomId: r.id, start: available ? filters.heure_debut : '', end: available ? filters.heure_fin : '' })} />
              ))}
            </div>
          )}
        </section>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="card animate-pop overflow-hidden">
            {selected ? (
              <>
                <div className="p-5 text-white" style={{ background: roomGradient(selected.name) }}>
                  <p className="text-xs font-semibold uppercase tracking-widest text-white/75">Réserver</p>
                  <h2 className="mt-1 editorial text-3xl">{selected.name}</h2>
                  <p className="mt-1 flex items-center gap-3 text-sm text-white/85">
                    <span className="flex items-center gap-1"><Icon name="users" size={14} /> {selected.capacity} places</span>
                    <span className="flex items-center gap-1"><Icon name="building" size={14} /> {selected.building}</span>
                  </p>
                </div>
                <div className="space-y-5 p-5">
                  <div>
                    <label htmlFor="booking-date" className="label">Jour</label>
                    <input id="booking-date" type="date" className="input" min={today()} value={draft.date}
                      onChange={(e) => setDraft({ ...draft, date: e.target.value, start: '', end: '' })} />
                    {draft.date && <p className="muted mt-1.5 text-xs capitalize">{fmtDateLong(draft.date)}</p>}
                  </div>
                  <RoomTimeline key={`${selected.id}-${refresh}`} roomId={selected.id} date={draft.date} start={draft.start} end={draft.end}
                    onPick={(s, e) => setDraft({ ...draft, start: s, end: e })} />
                  <BookingForm draft={draft} setDraft={setDraft}
                    onError={(m) => toast.push('error', m)}
                    onBooked={(b, count) => {
                      setBurst((n) => n + 1);
                      setRefresh((n) => n + 1);
                      toast.push('success', count && count > 1
                        ? count + ' réservations hebdomadaires créées pour ' + b.room_name
                        : b.status === 'pending'
                        ? `Demande envoyée : ${b.room_name}, en attente de validation`
                        : `C'est réservé ! ${b.room_name} le ${b.date}, ${b.heure_debut}–${b.heure_fin}`);
                    }} />
                </div>
              </>
            ) : (
              <p className="muted p-8 text-center text-sm">Sélectionnez une salle pour voir ses créneaux.</p>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
