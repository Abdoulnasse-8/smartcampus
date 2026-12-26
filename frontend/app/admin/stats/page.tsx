'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api, currentUser } from '@/lib/api';

interface Stats {
  month: string;
  occupancy: number;
  approved: number;
  daily: number[];
  rooms: { id: number; name: string; requests: number }[];
}

export default function StatsPage() {
  const [month, setMonth] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (currentUser()?.role !== 'admin') {
      setError('Accès réservé aux administrateurs.');
      return;
    }
    const controller = new AbortController();
    setError('');
    setStats(null);
    api.get<Stats>('/stats/occupancy', { params: { month: month || undefined }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setStats(data); })
      .catch(() => { if (!controller.signal.aborted) setError('Statistiques indisponibles.'); });
    return () => controller.abort();
  }, [month]);

  return (
    <AppShell title="Occupation des salles" subtitle="Demandes mensuelles pour les salles actives">
      <label className="mb-5 flex items-center gap-3 font-semibold">Mois
        <input className="surface-2 rounded-xl p-2" type="month" value={month || stats?.month || ''}
          onChange={e => setMonth(e.target.value)} />
      </label>
      {error ? <p role="alert">{error}</p> : !stats ? <p>Chargement…</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['Occupation', stats.occupancy.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %'],
              ['Demandes', stats.daily.reduce((a, b) => a + b, 0)],
              ['Réservations validées', stats.approved],
            ].map(([label, value]) => (
              <div className="card p-5" key={label}>
                <p className="muted text-sm">{label}</p>
                <strong className="text-3xl">{value}</strong>
              </div>
            ))}
          </div>
          <p className="muted my-4 text-sm">L’occupation correspond aux heures validées sur les heures d’ouverture du mois complet. Les demandes incluent tous les statuts.</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="mb-4 font-bold">Salles les plus demandées</h2>
              {!stats.rooms.length && <p>Aucune demande ce mois-ci.</p>}
              {stats.rooms.slice(0, 5).map(room => (
                <div key={room.id} className="mb-4">
                  <div className="flex justify-between"><span>{room.name}</span><strong>{room.requests}</strong></div>
                  <div className="mt-1 h-2 rounded-full bg-violet-500" style={{ width: room.requests / stats.rooms[0].requests * 100 + '%' }} />
                </div>
              ))}
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-bold">Demandes par jour</h2>
              <div className="grid grid-cols-7 gap-1 text-center">
                {stats.daily.map((count, i) => (
                  <div key={i} className={count ? 'rounded-lg bg-violet-600 py-2 text-white' : 'surface-2 rounded-lg py-2'}>
                    <div className="text-xs opacity-80">J{i + 1}</div>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
