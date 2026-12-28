'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Metric, SectionHeading, EmptyState } from '@/components/PageElements';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import { api, currentUser, errorMessage } from '@/lib/api';
import { roomGradient } from '@/lib/design';
import type { Equipment, Room } from '@/lib/types';

const empty = { name: '', capacity: '', building: '', floor: '', requires_approval: false };

export default function AdminRoomsPage() {
  const toast = useToast();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [form, setForm] = useState(empty);
  const [selected, setSelected] = useState<number[]>([]);
  const [newEquipment, setNewEquipment] = useState('');
  const [query, setQuery] = useState('');
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    const [r, e] = await Promise.all([api.get<Room[]>('/rooms', { params: { all: 1 } }), api.get<Equipment[]>('/equipments')]);
    setRooms(r.data); setEquipments(e.data);
  }, []);

  useEffect(() => {
    const ok = currentUser()?.role === 'admin';
    setAllowed(ok);
    if (ok) load().catch(() => { setLoadError(true); toast.push('error', 'Chargement impossible'); });
  }, [load, toast]);

  async function run(action: () => Promise<unknown>, success: string) {
    try { await action(); toast.push('success', success); await load(); }
    catch (err) { toast.push('error', errorMessage(err, 'Action impossible')); }
  }

  function create(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.post('/rooms', {
        name: form.name, capacity: Number(form.capacity), building: form.building || undefined,
        floor: form.floor === '' ? undefined : Number(form.floor), equipment_ids: selected, requires_approval: form.requires_approval,
      });
      setForm(empty); setSelected([]);
    }, `Salle « ${form.name} » créée`);
  }

  if (allowed === false) {
    return <AppShell title="Accès refusé"><p className="card p-8 text-center text-sm text-rose-600">Cette page est réservée aux administrateurs.</p></AppShell>;
  }

  return (
    <AppShell title="Gestion des salles" subtitle="Créez, désactivez et équipez les salles du campus">
      {loadError && <p className="card mb-5 p-5 text-rose-600" role="alert">Impossible de charger le catalogue. <button className="underline" onClick={() => { setLoadError(false); load().catch(() => setLoadError(true)); }}>Réessayer</button></p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Salles au catalogue" value={rooms?.length ?? '—'} icon="building" />
        <Metric label="Salles actives" value={rooms?.filter(r => r.is_active).length ?? '—'} icon="door" />
        <Metric label="Équipements disponibles" value={rooms ? equipments.length : '—'} icon="check" />
      </div>
      <details className="card mt-6 overflow-hidden"><summary className="cursor-pointer p-5 font-semibold">Ajouter une salle au campus</summary>
      <form onSubmit={create} className="grid gap-4 border-t hairline p-5 sm:grid-cols-2 xl:grid-cols-4">
        <div><label htmlFor="admin-room-name" className="label">Nom</label><input id="admin-room-name" required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label htmlFor="admin-room-capacity" className="label">Capacité</label><input id="admin-room-capacity" required type="number" min={1} className="input" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
        <div><label htmlFor="admin-room-building" className="label">Bâtiment</label><input id="admin-room-building" className="input" placeholder="Principal" value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} /></div>
        <div><label htmlFor="admin-room-floor" className="label">Étage</label><input id="admin-room-floor" type="number" className="input" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} /></div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium sm:col-span-2 xl:col-span-4">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={form.requires_approval} onChange={(e) => setForm({ ...form, requires_approval: e.target.checked })} />
          Salle sensible : les réservations nécessitent la validation d&apos;un administrateur
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
          {equipments.map((eq) => {
            const on = selected.includes(eq.id);
            return (
              <button type="button" aria-pressed={selected.includes(eq.id)} key={eq.id} onClick={() => setSelected(on ? selected.filter((i) => i !== eq.id) : [...selected, eq.id])}
                className={`chip !px-3 !py-1.5 !text-xs transition ${on ? '!bg-brand-500 !text-white' : 'hover:!bg-[var(--border)]'}`}>
                {on && <Icon name="check" size={12} />} {eq.name}
              </button>
            );
          })}
          <span className="flex gap-1.5">
            <input className="input !w-40 !py-1" aria-label="Nom du nouvel équipement" placeholder="Nouvel équipement" value={newEquipment} onChange={(e) => setNewEquipment(e.target.value)} />
            <button aria-label="Ajouter cet équipement" type="button" className="btn btn-sm" onClick={() => newEquipment && run(async () => { await api.post('/equipments', { name: newEquipment }); setNewEquipment(''); }, 'Équipement ajouté')}><Icon name="plus" size={13} /></button>
          </span>
        </div>
        <button type="submit" className="btn btn-primary sm:col-span-2 xl:col-span-4"><Icon name="plus" size={16} /> Créer la salle</button>
      </form></details>
      <SectionHeading title="Catalogue des espaces" description="Les salles désactivées restent visibles ici pour faciliter leur gestion." action={<input type="search" className="input sm:!w-64" aria-label="Rechercher une salle" placeholder="Nom ou bâtiment…" value={query} onChange={e => setQuery(e.target.value)} />} />

      {rooms && !rooms.some(r => `${r.name} ${r.building ?? ''}`.toLowerCase().includes(query.toLowerCase())) && <div className="card"><EmptyState title="Aucune salle à afficher" description="Ajoutez votre première salle ou modifiez votre recherche." icon="door" /></div>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rooms === null ? (loadError ? [] : [0, 1, 2]).map((i) => <div key={i} className="skeleton h-40" />) : rooms.filter(r => `${r.name} ${r.building ?? ''}`.toLowerCase().includes(query.toLowerCase())).map((r, i) => (
          <div key={r.id} className={`card animate-fade-up overflow-hidden ${r.is_active ? '' : 'opacity-60'}`} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="flex items-center justify-between p-4 text-white" style={{ background: roomGradient(r.name) }}>
              <div><p className="font-extrabold">{r.name}</p><p className="text-xs text-white/80">{r.building} · {r.capacity} places</p></div>
              <span className="chip !bg-black/25 !text-white">{r.is_active ? 'Active' : 'Désactivée'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 p-3">
              {Boolean(r.requires_approval) && <span className="chip !bg-amber-500/15 !text-amber-700 dark:!text-amber-300">Validation requise</span>}
              <span className="flex-1" />
              <button className="btn btn-sm" onClick={() => run(() => api.put(`/rooms/${r.id}`, { is_active: !r.is_active }), r.is_active ? 'Salle désactivée' : 'Salle activée')}>{r.is_active ? 'Désactiver' : 'Activer'}</button>
              <button className="btn btn-sm btn-danger" onClick={() => window.confirm(`Supprimer ${r.name} ?`) && run(() => api.delete(`/rooms/${r.id}`), 'Salle supprimée')}>Supprimer</button>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
