'use client';

import { useEffect, useMemo, useState } from 'react';
import AppShell from '@/components/AppShell';
import { EmptyState, LoadingState } from '@/components/PageElements';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import { api } from '@/lib/api';
import { hueOf, isoDate } from '@/lib/design';
import type { CalendarEvent, Room } from '@/lib/types';

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export default function CalendarPage() {
  const toast = useToast();
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [cursor, setCursor] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  const days = useMemo(() => {
    if (mode === 'week') { const s = mondayOf(cursor); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const start = mondayOf(first);
    const count = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7) * 7;
    return Array.from({ length: count }, (_, i) => addDays(start, i));
  }, [mode, cursor]);

  const from = isoDate(days[0]);
  const to = isoDate(days[days.length - 1]);

  useEffect(() => { api.get<Room[]>('/rooms').then(({ data }) => setRooms(data)).catch(() => {}); }, []);
  useEffect(() => {
    setEvents(null);
    const params: Record<string, string> = { from, to };
    if (roomId) params.room_id = roomId;
    api.get<CalendarEvent[]>('/bookings/calendar', { params })
      .then(({ data }) => setEvents(data))
      .catch(() => { setEvents([]); toast.push('error', 'Impossible de charger le calendrier'); });
  }, [from, to, roomId, toast]);

  const byDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    (events ?? []).filter((e) => !onlyMine || e.mine).forEach((e) => (map[e.date] ??= []).push(e));
    return map;
  }, [events, onlyMine]);

  const shift = (n: number) => setCursor(mode === 'week' ? addDays(cursor, 7 * n) : new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const title = mode === 'week'
    ? `${days[0].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
    : cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const maxPerCell = mode === 'month' ? 3 : 50;
  const today = isoDate(new Date());

  return (
    <AppShell title="Calendrier" subtitle="Toutes les occupations du campus — vos réservations ressortent en couleur">
      <div className="card animate-fade-up mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="flex items-center gap-1.5">
          <button onClick={() => shift(-1)} className="btn btn-sm !p-2" aria-label="Précédent"><span className="rotate-180"><Icon name="arrow" size={15} /></span></button>
          <button onClick={() => setCursor(new Date())} className="btn btn-sm">Aujourd&apos;hui</button>
          <button onClick={() => shift(1)} className="btn btn-sm !p-2" aria-label="Suivant"><Icon name="arrow" size={15} /></button>
        </div>
        <h2 className="min-w-40 flex-1 text-base font-extrabold capitalize">{title}</h2>
        <select aria-label="Filtrer par salle" className="input !w-auto max-w-full" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
          <option value="">Toutes les salles</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} className="h-4 w-4 accent-brand-600" /> Les miennes
        </label>
        <div className="surface-2 flex rounded-lg p-0.5">
          {(['week', 'month'] as const).map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${mode === m ? 'bg-[var(--surface)] shadow' : 'muted'}`}>
              {m === 'week' ? 'Semaine' : 'Mois'}
            </button>
          ))}
        </div>
      </div>

      <div className="card hidden animate-fade-up overflow-hidden md:block [animation-delay:90ms]">
        <div className="hairline grid grid-cols-7 border-b">
          {DAYS.map((d) => <div key={d} className="muted px-2 py-2.5 text-center text-xs font-bold uppercase tracking-wider">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const key = isoDate(day);
            const list = byDay[key] ?? [];
            const outside = mode === 'month' && day.getMonth() !== cursor.getMonth();
            return (
              <div key={key} className={`hairline min-h-28 border-b border-r p-1.5 sm:min-h-32 ${i % 7 === 6 ? '!border-r-0' : ''} ${outside ? 'surface-2 opacity-50' : ''} ${mode === 'week' ? 'sm:min-h-72' : ''}`}>
                <div className="mb-1.5 flex justify-end">
                  <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1 text-[11px] font-bold tabular-nums ${key === today ? 'bg-brand-500 text-white' : 'muted'}`}>{day.getDate()}</span>
                </div>
                <div className="space-y-1">
                  {events === null && i % 3 === 0 && <div className="skeleton h-9" />}
                  {list.slice(0, maxPerCell).map((e) => {
                    const h = hueOf(e.room_name);
                    return (
                      <div key={e.id} title={`${e.room_name}${e.purpose ? ` — ${e.purpose}` : ''}`}
                        className={`overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-[11px] leading-tight transition hover:scale-[1.03] ${e.mine ? 'font-semibold shadow-sm' : 'opacity-75'}`}
                        style={{
                          borderLeftColor: `hsl(${h} 75% 55%)`,
                          background: e.mine ? `hsl(${h} 80% 55% / 0.22)` : `hsl(${h} 30% 55% / 0.12)`,
                        }}>
                        <div className="tabular-nums">{e.heure_debut}–{e.heure_fin}</div>
                        <div className="truncate">{e.room_name}{e.status === 'pending' ? ' ⏳' : ''}</div>
                      </div>
                    );
                  })}
                  {list.length > maxPerCell && (
                    <button onClick={() => { setCursor(day); setMode('week'); }} className="px-1 text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-300">+{list.length - maxPerCell} autres</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="space-y-3 md:hidden">
        {events === null ? <LoadingState label="Chargement de votre agenda…" /> : Object.keys(byDay).length === 0 ? <div className="card"><EmptyState title="Un agenda encore libre" description="Aucune réservation pour cette période et ces filtres." /></div> : days.filter(day => byDay[isoDate(day)]?.length).map(day => (
          <section className="card p-5" key={isoDate(day)}>
            <h2 className="mb-4 font-semibold capitalize">{day.toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'})}{isoDate(day) === today && <span className="chip ml-2">Aujourd’hui</span>}</h2>
            <div className="space-y-4">{byDay[isoDate(day)].map(event => <article key={event.id} className="flex gap-4 border-l-2 border-brand-300 pl-3"><p className="muted shrink-0 text-xs tabular-nums">{event.heure_debut}<br />{event.heure_fin}</p><div className="min-w-0"><p className="font-semibold">{event.room_name}</p>{event.mine && event.purpose && <p className="muted mt-1 break-words text-sm">{event.purpose}</p>}<span className="chip mt-2">{event.status === 'pending' ? 'En attente' : event.mine ? 'Ma réservation' : 'Occupée'}</span></div></article>)}</div>
          </section>
        ))}
      </div>
      <p className="muted mt-3 text-xs">⏳ en attente de validation · le motif n&apos;est visible que pour vos propres réservations.</p>
    </AppShell>
  );
}
