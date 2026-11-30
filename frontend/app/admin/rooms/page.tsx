'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { api, currentUser, errorMessage } from '@/lib/api';
import type { Equipment, Room } from '@/lib/types';

const input = 'w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm';
const empty = { name: '', capacity: '', building: '', floor: '', requires_approval: false };

export default function AdminRoomsPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [form, setForm] = useState(empty);
  const [selected, setSelected] = useState<number[]>([]);
  const [newEquipment, setNewEquipment] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [r, e] = await Promise.all([
      api.get<Room[]>('/rooms', { params: { all: 1 } }),
      api.get<Equipment[]>('/equipments'),
    ]);
    setRooms(r.data);
    setEquipments(e.data);
  }, []);

  useEffect(() => {
    const ok = currentUser()?.role === 'admin';
    setAllowed(ok);
    if (ok) load().catch(() => setError('Chargement impossible'));
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Action impossible'));
    }
  }

  function create(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.post('/rooms', {
        name: form.name,
        capacity: Number(form.capacity),
        building: form.building || undefined,
        floor: form.floor === '' ? undefined : Number(form.floor),
        equipment_ids: selected,
        requires_approval: form.requires_approval,
      });
      setForm(empty);
      setSelected([]);
    });
  }

  if (allowed === false) {
    return (
      <>
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 text-sm text-red-600">
          Accès réservé aux administrateurs.
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-bold text-slate-900">Administration des salles</h1>
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        <form onSubmit={create} className="mt-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <input required placeholder="Nom" className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input required type="number" min={1} placeholder="Capacité" className={input} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          <input placeholder="Bâtiment" className={input} value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} />
          <input type="number" placeholder="Étage" className={input} value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
          <label className="flex items-center gap-2 text-sm sm:col-span-4">
            <input type="checkbox" checked={form.requires_approval}
              onChange={(e) => setForm({ ...form, requires_approval: e.target.checked })} />
            Salle sensible : les réservations nécessitent la validation d&apos;un admin
          </label>
          <div className="flex flex-wrap gap-3 text-sm sm:col-span-4">
            {equipments.map((eq) => (
              <label key={eq.id} className="flex items-center gap-1">
                <input type="checkbox" checked={selected.includes(eq.id)}
                  onChange={(e) => setSelected(e.target.checked ? [...selected, eq.id] : selected.filter((i) => i !== eq.id))} />
                {eq.name}
              </label>
            ))}
          </div>
          <button type="submit" className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 sm:col-span-4">
            Créer la salle
          </button>
        </form>

        <div className="mt-4 flex gap-2">
          <input placeholder="Nouvel équipement" className={input + ' max-w-xs'} value={newEquipment} onChange={(e) => setNewEquipment(e.target.value)} />
          <button
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            onClick={() => newEquipment && run(async () => { await api.post('/equipments', { name: newEquipment }); setNewEquipment(''); })}
          >
            Ajouter
          </button>
        </div>

        <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Salle</th>
                <th className="px-4 py-3 font-medium">Bâtiment</th>
                <th className="px-4 py-3 font-medium">Capacité</th>
                <th className="px-4 py-3 font-medium">Validation</th>
                <th className="px-4 py-3 font-medium">État</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.building}</td>
                  <td className="px-4 py-3 text-slate-600">{r.capacity}</td>
                  <td className="px-4 py-3 text-slate-600">{r.requires_approval ? 'Requise' : '—'}</td>
                  <td className="px-4 py-3">
                    <span className={r.is_active ? 'text-green-600' : 'text-slate-400'}>{r.is_active ? 'Active' : 'Désactivée'}</span>
                  </td>
                  <td className="space-x-2 px-4 py-3 text-right">
                    <button className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                      onClick={() => run(() => api.put(`/rooms/${r.id}`, { is_active: !r.is_active }))}>
                      {r.is_active ? 'Désactiver' : 'Activer'}
                    </button>
                    <button className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                      onClick={() => window.confirm(`Supprimer ${r.name} ?`) && run(() => api.delete(`/rooms/${r.id}`))}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
