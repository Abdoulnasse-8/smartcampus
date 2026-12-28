'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Metric } from '@/components/PageElements';
import CountUp from '@/components/CountUp';
import Icon, { IconName } from '@/components/Icon';
import { useToast } from '@/components/Providers';
import StatusBadge from '@/components/StatusBadge';
import { api, currentUser, errorMessage } from '@/lib/api';
import { makeQrMatrix } from '@/lib/qr';
import { fmtDateLong, isoDate, roomGradient } from '@/lib/design';
import type { Booking, BookingStatus } from '@/lib/types';

const PAGE_SIZE = 8;

function greeting(): string {
  const h = new Date().getHours();
  return h < 6 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}

function countdown(b: Booking): string {
  const ms = new Date(`${b.date}T${b.heure_debut}:00`).getTime() - Date.now();
  if (ms <= 0) return 'en cours';
  const min = Math.round(ms / 60000);
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `dans ${h} h ${String(min % 60).padStart(2, '0')}`;
  const d = Math.floor(h / 24);
  return `dans ${d} jour${d > 1 ? 's' : ''}`;
}

export default function DashboardPage() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [all, setAll] = useState<Booking[] | null>(null);
  const [rows, setRows] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [draft, setDraft] = useState({ date: '', heure_debut: '', heure_fin: '', purpose: '' });
  const [checkInQr, setCheckInQr] = useState<{ id: number; url: string; matrix: boolean[][] } | null>(null);
  const [suggestion, setSuggestion] = useState<{ id: number; name: string; building: string; date: string; heure_debut: string; heure_fin: string } | null>(null);

  useEffect(() => setName((currentUser()?.name ?? '').split(' ')[0]), []);

  const loadAll = useCallback(async () => {
    try {
      const { data } = await api.get<Booking[]>('/bookings', { params: { limit: 100 } });
      setAll(data);
    } catch { setAll([]); }
  }, []);

  const loadPage = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
      (['status', 'from', 'to'] as const).forEach((k) => { if (filters[k]) params[k] = filters[k]; });
      const res = await api.get<Booking[]>('/bookings', { params });
      setRows(res.data);
      setTotal(Number(res.headers['x-total-count'] ?? res.data.length));
    } catch {
      toast.push('error', 'Impossible de charger vos réservations');
    } finally { setLoading(false); }
  }, [page, filters, toast]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { loadPage(); }, [loadPage]);
  useEffect(() => { api.get('/rooms/next-available').then(({ data }) => setSuggestion(data)).catch(() => setSuggestion(null)); }, []);

  const reload = () => { loadAll(); loadPage(); };

  const today = isoDate(new Date());
  const month = today.slice(0, 7);
  const stats = useMemo(() => {
    const list = all ?? [];
    const active = list.filter((b) => b.status === 'approved' || b.status === 'pending');
    const upcoming = active.filter((b) => `${b.date}T${b.heure_fin}` >= `${today}T${new Date().toTimeString().slice(0, 5)}`)
      .sort((a, b) => `${a.date}T${a.heure_debut}`.localeCompare(`${b.date}T${b.heure_debut}`));
    return {
      upcoming: upcoming.length,
      next: upcoming[0],
      pending: list.filter((b) => b.status === 'pending').length,
      month: list.filter((b) => b.date.startsWith(month) && (b.status === 'approved' || b.status === 'pending')).length,
      cancelled: list.filter((b) => b.status === 'cancelled').length,
    };
  }, [all, month, today]);

  const heat = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const count: Record<string, number> = {};
    (all ?? []).filter((b) => b.status === 'approved' || b.status === 'pending').forEach((b) => { count[b.date] = (count[b.date] ?? 0) + 1; });
    return { days, offset, count };
  }, [all, month]);

  async function cancel(id: number) {
    if (!window.confirm('Annuler cette réservation ?')) return;
    try { await api.delete(`/bookings/${id}`); toast.push('success', 'Réservation annulée, le créneau est libéré'); reload(); }
    catch (err) { toast.push('error', errorMessage(err, "Impossible d'annuler")); }
  }
  async function saveEdit() {
    if (!editing) return;
    try { await api.put(`/bookings/${editing.id}`, draft); setEditing(null); toast.push('success', 'Réservation modifiée'); reload(); }
    catch (err) { toast.push('error', errorMessage(err, 'Modification impossible')); }
  }

  async function showCheckInQr(id: number) {
    try {
      const { data } = await api.post<{ check_in_url: string }>(`/bookings/${id}/check-in-code`);
      // Keep the host used to open the app so a phone on the same LAN can scan it.
      const checkInUrl = new URL(data.check_in_url);
      const url = `${window.location.origin}${checkInUrl.pathname}${checkInUrl.search}`;
      setCheckInQr({ id, url, matrix: makeQrMatrix(url) });
    } catch (err) {
      toast.push('error', errorMessage(err, 'Le QR sera disponible 15 minutes avant le début du créneau'));
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const cards: { label: string; value: number; icon: IconName; tone: string }[] = [
    { label: 'À venir', value: stats.upcoming, icon: 'calendar', tone: 'from-brand-500 to-violet-500' },
    { label: 'En attente', value: stats.pending, icon: 'clock', tone: 'from-amber-500 to-orange-500' },
    { label: 'Ce mois-ci', value: stats.month, icon: 'sparkles', tone: 'from-emerald-500 to-teal-500' },
    { label: 'Annulées', value: stats.cancelled, icon: 'x', tone: 'from-slate-500 to-slate-600' },
  ];

  return (
    <AppShell
      title={`${greeting()}${name ? `, ${name}` : ''}`}
      subtitle="Voici un aperçu de vos réservations"
      actions={<Link href="/rooms" className="btn btn-primary"><Icon name="plus" size={16} /> Nouvelle réservation</Link>}
    >
      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c, i) => (
          <Metric key={c.label} label={c.label} icon={c.icon}
            value={all ? <CountUp value={c.value} /> : <span className="skeleton inline-block h-8 w-10" />} />
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_20rem]">
        {/* Prochaine réservation */}
        <div className="card animate-fade-up relative overflow-hidden p-0 [animation-delay:200ms]">
          {stats.next ? (
            <div className="flex h-full flex-col justify-between p-6 text-white" style={{ background: roomGradient(stats.next.room_name) }}>
              <div className="absolute inset-0 pointer-events-none opacity-10 bg-[repeating-linear-gradient(90deg,transparent,transparent_48px,white_49px,transparent_50px)]" />
              <p className="relative text-xs font-bold uppercase tracking-widest text-white/75">Prochaine réservation</p>
              <div className="relative mt-4">
                <p className="editorial text-4xl sm:text-5xl">{stats.next.room_name}</p>
                <p className="mt-1 text-base capitalize text-white/90">{fmtDateLong(stats.next.date)} · {stats.next.heure_debut}–{stats.next.heure_fin}</p>
                {stats.next.purpose && <p className="mt-1 text-sm text-white/75">{stats.next.purpose}</p>}
              </div>
              <span className="relative mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm font-bold backdrop-blur">
                <Icon name="clock" size={15} /> {countdown(stats.next)}
              </span>
            </div>
          ) : (
            <div className="grid h-full min-h-48 place-items-center p-6 text-center">
              <div>
                <Icon name="calendar" size={34} className="muted mx-auto mb-3 opacity-60" />
                <p className="font-semibold">{all ? 'Aucune réservation à venir' : 'Chargement…'}</p>
                <p className="muted mt-1 text-sm">Réservez une salle en quelques secondes.</p>
                <Link href="/rooms" className="btn btn-primary btn-sm mt-4">Trouver une salle</Link>
              </div>
            </div>
          )}
        </div>

        {/* Carte de chaleur du mois */}
        <div className="card animate-fade-up p-5 [animation-delay:260ms]">
          <p className="mb-3 text-sm font-bold capitalize">{new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
          <div className="muted mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: heat.offset }).map((_, i) => <span key={`o${i}`} />)}
            {Array.from({ length: heat.days }, (_, i) => {
              const day = `${month}-${String(i + 1).padStart(2, '0')}`;
              const n = heat.count[day] ?? 0;
              return (
                <span key={day} title={n ? `${n} réservation${n > 1 ? 's' : ''}` : ''}
                  className={`grid aspect-square place-items-center rounded-md text-[10px] font-semibold tabular-nums ${
                    n >= 2 ? 'bg-brand-600 text-white' : n === 1 ? 'bg-brand-400 text-white' : 'surface-2'
                  } ${day === today ? 'ring-2 ring-brand-700' : ''}`}>
                  {i + 1}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {suggestion && <Link href="/rooms" className="card card-hover mt-5 flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="eyebrow text-brand-700">Votre prochain créneau libre</p><p className="mt-1 font-semibold">{suggestion.name} · {fmtDateLong(suggestion.date)} · {suggestion.heure_debut}–{suggestion.heure_fin}</p><p className="muted text-sm">{suggestion.building} · dans les 7 prochains jours</p></div><span className="btn btn-primary btn-sm">Explorer les salles</span></Link>}

      {/* Historique */}
      <section className="card animate-fade-up mt-5 p-0 [animation-delay:320ms]">
        <div className="hairline flex flex-wrap items-end justify-between gap-3 border-b p-4">
          <div>
            <h2 className="text-lg font-extrabold">Historique</h2>
            <p className="muted text-xs">{total} réservation{total > 1 ? 's' : ''}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filtrer par statut" className="input !w-auto" value={filters.status} onChange={(e) => { setPage(1); setFilters({ ...filters, status: e.target.value }); }}>
              <option value="">Tous les statuts</option>
              <option value="pending">En attente</option><option value="approved">Validées</option>
              <option value="rejected">Refusées</option><option value="cancelled">Annulées</option>
            </select>
            <input type="date" className="input !w-auto" value={filters.from} onChange={(e) => { setPage(1); setFilters({ ...filters, from: e.target.value }); }} aria-label="Du" />
            <input type="date" className="input !w-auto" value={filters.to} onChange={(e) => { setPage(1); setFilters({ ...filters, to: e.target.value }); }} aria-label="Au" />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-12" />)}</div>
        ) : rows.length === 0 ? (
          <p className="muted p-10 text-center text-sm">Aucune réservation ne correspond à ces filtres.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="workspace-table">
              <thead className="muted text-xs uppercase tracking-wider">
                <tr><th className="px-4 py-3 font-semibold">Salle</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 font-semibold">Horaire</th><th className="px-4 py-3 font-semibold">Motif</th><th className="px-4 py-3 font-semibold">Statut</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {rows.map((b) => editing?.id === b.id ? (
                  <tr key={b.id} className="hairline border-t bg-brand-500/5">
                    <td data-label="Salle" className="px-4 py-3 font-bold">{b.room_name}</td>
                    <td data-label="Date" className="px-2 py-2"><input type="date" aria-label="Date de la réservation" className="input" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></td>
                    <td data-label="Horaire" className="px-2 py-2"><div className="flex gap-1">
                      <input type="time" aria-label="Heure de début" className="input" value={draft.heure_debut} onChange={(e) => setDraft({ ...draft, heure_debut: e.target.value })} />
                      <input type="time" aria-label="Heure de fin" className="input" value={draft.heure_fin} onChange={(e) => setDraft({ ...draft, heure_fin: e.target.value })} /></div></td>
                    <td data-label="Motif" className="px-2 py-2"><input aria-label="Motif" className="input" maxLength={200} value={draft.purpose} onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} /></td>
                    <td data-label="Statut" />
                    <td data-label="Actions" className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                      <button onClick={saveEdit} className="btn btn-primary btn-sm">Enregistrer</button>
                      <button onClick={() => setEditing(null)} className="btn btn-sm">Annuler</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={b.id} className="hairline border-t transition hover:bg-[var(--surface-2)]">
                    <td data-label="Salle" className="px-4 py-3"><span className="flex items-center gap-2.5 font-bold"><span className="h-6 w-1.5 rounded-full" style={{ background: roomGradient(b.room_name) }} />{b.room_name}</span></td>
                    <td data-label="Date" className="px-4 py-3 tabular-nums">{b.date}</td>
                    <td data-label="Horaire" className="px-4 py-3 tabular-nums">{b.heure_debut} – {b.heure_fin}</td>
                    <td data-label="Motif" className="muted px-4 py-3">{b.purpose || '—'}</td>
                    <td data-label="Statut" className="px-4 py-3"><StatusBadge status={b.status as BookingStatus} /></td>
                    <td data-label="Actions" className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                      {(b.status === 'pending' || b.status === 'approved') && (<>
                        {b.status === 'approved' && !b.checked_in_at && <button className="btn btn-sm" onClick={() => showCheckInQr(b.id)}>QR arrivée</button>}
                        {b.checked_in_at && <span className="text-xs font-semibold text-emerald-600">Arrivée enregistrée</span>}
                        <button className="btn btn-sm" onClick={() => { setEditing(b); setDraft({ date: b.date, heure_debut: b.heure_debut, heure_fin: b.heure_fin, purpose: b.purpose ?? '' }); }}><Icon name="pencil" size={13} /> Modifier</button>
                        <button className="btn btn-sm btn-danger" onClick={() => cancel(b.id)}>Annuler</button>
                      </>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="hairline flex items-center justify-between border-t p-3 text-sm">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn btn-sm">← Précédent</button>
            <span className="muted">Page {page} / {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn btn-sm">Suivant →</button>
          </div>
        )}
      </section>
      {checkInQr && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="QR code d’arrivée">
          <div className="card w-full max-w-sm p-6 text-center">
            <h2 className="text-lg font-extrabold">QR d’arrivée</h2>
            <p className="muted mt-1 text-sm">À présenter au personnel. Valable uniquement autour du début du créneau.</p>
            <svg className="mx-auto mt-4 aspect-square w-full max-w-64" viewBox={`0 0 ${checkInQr.matrix.length + 8} ${checkInQr.matrix.length + 8}`} role="img" aria-label="QR code à usage unique" shapeRendering="crispEdges">
              <rect width="100%" height="100%" fill="white" />
              <path fill="black" d={checkInQr.matrix.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${x + 4} ${y + 4}h1v1h-1z`] : [])).join(' ')} />
            </svg>
            <p className="muted mt-2 break-all text-xs">Réservation #{checkInQr.id}</p>
            <button className="btn btn-primary mt-4 w-full" onClick={() => setCheckInQr(null)}>Fermer</button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
