'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { isoDate, toMin } from '@/lib/design';
import type { BookingStatus } from '@/lib/types';

const OPEN = 8;
const CLOSE = 20;
const MAX_HOURS = 4;
const HOURS = Array.from({ length: CLOSE - OPEN }, (_, i) => OPEN + i);
const pad = (h: number) => `${String(h).padStart(2, '0')}:00`;

interface Planning { id: number; heure_debut: string; heure_fin: string; status: BookingStatus }

/**
 * Frise horaire d'une salle pour un jour donné : les heures occupées sont grisées,
 * on clique sur une heure libre (puis une seconde) pour choisir son créneau.
 */
export default function RoomTimeline({
  roomId, date, start, end, onPick,
}: { roomId: number; date: string; start: string; end: string; onPick: (start: string, end: string) => void }) {
  const [planning, setPlanning] = useState<Planning[] | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null);

  useEffect(() => {
    if (!date) { setPlanning([]); return; }
    let alive = true;
    setPlanning(null);
    api.get<{ planning: Planning[] }>(`/rooms/${roomId}`, { params: { date } })
      .then(({ data }) => alive && setPlanning(data.planning))
      .catch(() => alive && setPlanning([]));
    return () => { alive = false; };
  }, [roomId, date]);

  const busy = useMemo(() => {
    const map = new Map<number, BookingStatus>();
    (planning ?? []).forEach((p) => {
      HOURS.forEach((h) => {
        if (toMin(p.heure_debut) < (h + 1) * 60 && toMin(p.heure_fin) > h * 60) map.set(h, p.status);
      });
    });
    return map;
  }, [planning]);

  const selStart = start ? toMin(start) / 60 : null;
  const selEnd = end ? toMin(end) / 60 : null;
  const inSel = (h: number) => selStart !== null && selEnd !== null && h >= selStart && h < selEnd;

  const nowH = useMemo(() => {
    if (date !== isoDate(new Date())) return null;
    const n = new Date();
    return n.getHours() + n.getMinutes() / 60;
  }, [date]);

  function click(h: number) {
    if (busy.has(h)) return;
    if (anchor === null) {
      setAnchor(h);
      onPick(pad(h), pad(h + 1));
      return;
    }
    const [a, b] = h >= anchor ? [anchor, h] : [h, anchor];
    const range = HOURS.filter((x) => x >= a && x <= b);
    if (range.some((x) => busy.has(x)) || range.length > MAX_HOURS) {
      setAnchor(h);
      onPick(pad(h), pad(h + 1));
      return;
    }
    setAnchor(null);
    onPick(pad(a), pad(b + 1));
  }

  return (
    <div>
      <div className="relative">
        <div className="grid grid-cols-12 gap-1">
          {HOURS.map((h) => {
            const status = busy.get(h);
            const selected = inSel(h);
            const past = nowH !== null && h + 1 <= nowH;
            return (
              <button
                key={h} type="button" disabled={Boolean(status) || planning === null}
                onClick={() => click(h)}
                title={status ? 'Occupé' : `${pad(h)} – ${pad(h + 1)}`}
                className={`h-12 rounded-lg border text-[10px] font-semibold transition ${
                  status
                    ? status === 'pending'
                      ? 'cursor-not-allowed border-amber-400/40 bg-amber-400/20 text-amber-700 dark:text-amber-300'
                      : 'cursor-not-allowed border-rose-400/30 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : selected
                      ? 'border-transparent bg-gradient-to-b from-brand-500 to-violet-500 text-white shadow-md shadow-brand-500/40'
                      : `hairline surface-2 hover:-translate-y-0.5 hover:border-brand-400 ${past ? 'opacity-40' : ''}`
                } ${planning === null ? 'skeleton !border-0' : ''}`}
              >
                {status ? '✕' : selected ? '✓' : ''}
              </button>
            );
          })}
        </div>
        {nowH !== null && nowH >= OPEN && nowH <= CLOSE && (
          <span className="pointer-events-none absolute -top-1 bottom-0 w-0.5 rounded bg-rose-500" style={{ left: `${((nowH - OPEN) / (CLOSE - OPEN)) * 100}%` }}>
            <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-rose-500" />
          </span>
        )}
      </div>
      <div className="muted mt-1.5 grid grid-cols-12 gap-1 text-center text-[10px] tabular-nums">
        {HOURS.map((h) => <span key={h}>{h}</span>)}
      </div>
      <div className="muted mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded surface-2 border hairline" /> Libre</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-brand-500" /> Votre choix</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-rose-500/40" /> Occupé</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-amber-400/50" /> En attente</span>
      </div>
      <p className="muted mt-2 text-[11px]">Cliquez sur une heure, puis sur une seconde pour choisir une plage (4 h maximum).</p>
    </div>
  );
}
