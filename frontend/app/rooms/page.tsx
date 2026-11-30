'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import RoomCard from '@/components/RoomCard';
import BookingForm from '@/components/BookingForm';
import { api } from '@/lib/api';
import type { Room } from '@/lib/types';

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    date: '',
    heure_debut: '',
    heure_fin: '',
    capacity: '',
    building: '',
  });
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  const [available, setAvailable] = useState<Room[] | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setSearchError('');
    setSearching(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const { data } = await api.get<Room[]>('/rooms/available', { params });
      setAvailable(data);
    } catch (err: any) {
      setAvailable(null);
      setSearchError(err?.response?.data?.error ?? 'Recherche impossible');
    } finally {
      setSearching(false);
    }
  }

  const shown = available ?? rooms;
  const field = 'w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm';

  useEffect(() => {
    api
      .get<Room[]>('/rooms')
      .then(({ data }) => setRooms(data))
      .catch(() => setError('Impossible de charger les salles'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-bold text-slate-900">Salles disponibles</h1>
        <p className="mt-1 text-sm text-slate-500">
          Consultez les salles et réservez un créneau
        </p>

        <form onSubmit={search} className="mt-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <input type="date" required className={field} value={filters.date}
            onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
          <input type="time" required className={field} value={filters.heure_debut}
            onChange={(e) => setFilters({ ...filters, heure_debut: e.target.value })} />
          <input type="time" required className={field} value={filters.heure_fin}
            onChange={(e) => setFilters({ ...filters, heure_fin: e.target.value })} />
          <input type="number" min={0} placeholder="Capacité min." className={field} value={filters.capacity}
            onChange={(e) => setFilters({ ...filters, capacity: e.target.value })} />
          <input type="text" placeholder="Bâtiment" className={field} value={filters.building}
            onChange={(e) => setFilters({ ...filters, building: e.target.value })} />
          <div className="flex gap-2">
            <button type="submit" disabled={searching}
              className="flex-1 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
              Rechercher
            </button>
            {available && (
              <button type="button" onClick={() => setAvailable(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600">
                Réinitialiser
              </button>
            )}
          </div>
          {searchError && <p className="text-sm text-red-600 sm:col-span-3">{searchError}</p>}
        </form>

        {loading && <p className="mt-6 text-sm text-slate-500">Chargement…</p>}
        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <section>
              <div className="grid gap-3">
                {available && shown.length === 0 && (
                  <p className="text-sm text-slate-500">Aucune salle disponible sur ce créneau.</p>
                )}
                {shown.map((room) => (
                  <RoomCard key={room.id} room={room} />
                ))}
              </div>
            </section>

            <section>
              {rooms.length > 0 ? (
                <BookingForm rooms={rooms} />
              ) : (
                <p className="text-sm text-slate-500">Aucune salle disponible.</p>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
