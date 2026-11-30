'use client';

import { useEffect, useMemo, useState } from 'react';
import Navbar from '@/components/Navbar';
import StatusBadge from '@/components/StatusBadge';
import { api } from '@/lib/api';
import type { CalendarEvent } from '@/lib/types';

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export default function CalendarPage() {
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [cursor, setCursor] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState('');

  // Jours affichés : 7 jours (semaine) ou grille complète du mois (lundi à dimanche)
  const days = useMemo(() => {
    if (mode === 'week') {
      const start = mondayOf(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const start = mondayOf(first);
    const count = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7) * 7;
    return Array.from({ length: count }, (_, i) => addDays(start, i));
  }, [mode, cursor]);

  const from = iso(days[0]);
  const to = iso(days[days.length - 1]);

  useEffect(() => {
    api
      .get<CalendarEvent[]>('/bookings/calendar', { params: { from, to } })
      .then(({ data }) => { setEvents(data); setError(''); })
      .catch(() => setError('Impossible de charger le calendrier'));
  }, [from, to]);

  const byDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    events.forEach((e) => (map[e.date] ??= []).push(e));
    return map;
  }, [events]);

  function shift(n: number) {
    setCursor(mode === 'week' ? addDays(cursor, 7 * n) : new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  }

  const title =
    mode === 'week'
      ? `Semaine du ${days[0].toLocaleDateString('fr-FR')} au ${days[6].toLocaleDateString('fr-FR')}`
      : cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const maxPerCell = mode === 'month' ? 3 : 50;
  const today = iso(new Date());

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold capitalize text-slate-900">{title}</h1>
          <div className="flex items-center gap-2 text-sm">
            <button onClick={() => shift(-1)} className="rounded-md border border-slate-300 px-3 py-1.5">←</button>
            <button onClick={() => setCursor(new Date())} className="rounded-md border border-slate-300 px-3 py-1.5">Aujourd&apos;hui</button>
            <button onClick={() => shift(1)} className="rounded-md border border-slate-300 px-3 py-1.5">→</button>
            <div className="ml-2 flex overflow-hidden rounded-md border border-slate-300">
              {(['week', 'month'] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)}
                  className={`px-3 py-1.5 ${mode === m ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700'}`}>
                  {m === 'week' ? 'Semaine' : 'Mois'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        <div className="mt-4 grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 text-xs">
          {DAYS.map((d) => (
            <div key={d} className="bg-slate-100 px-2 py-2 text-center font-medium text-slate-600">{d}</div>
          ))}
          {days.map((day) => {
            const key = iso(day);
            const list = byDay[key] ?? [];
            const outside = mode === 'month' && day.getMonth() !== cursor.getMonth();
            return (
              <div key={key} className={`min-h-28 bg-white p-1.5 ${outside ? 'opacity-40' : ''}`}>
                <div className={`mb-1 text-right text-[11px] ${key === today ? 'font-bold text-indigo-600' : 'text-slate-400'}`}>
                  {day.getDate()}
                </div>
                <div className="space-y-1">
                  {list.slice(0, maxPerCell).map((e) => (
                    <div key={e.id}
                      title={e.purpose || e.room_name}
                      className={`rounded px-1.5 py-1 leading-tight ${e.mine ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-700'}`}>
                      <div className="font-medium">{e.heure_debut}–{e.heure_fin}</div>
                      <div className="truncate">{e.room_name}</div>
                      {e.status === 'pending' && <StatusBadge status="pending" />}
                    </div>
                  ))}
                  {list.length > maxPerCell && (
                    <button onClick={() => { setCursor(day); setMode('week'); }} className="text-[11px] text-indigo-600 hover:underline">
                      +{list.length - maxPerCell} autres
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          <span className="mr-1 inline-block h-2 w-2 rounded-sm bg-indigo-300" /> mes réservations
          <span className="ml-4 mr-1 inline-block h-2 w-2 rounded-sm bg-slate-300" /> autres utilisateurs
        </p>
      </main>
    </>
  );
}
