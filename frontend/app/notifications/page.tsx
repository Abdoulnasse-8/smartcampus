'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { LoadingState } from '@/components/PageElements';
import Icon from '@/components/Icon';
import { api, errorMessage } from '@/lib/api';

interface Notice {
  id: number;
  event: string;
  delivery_status: 'sent' | 'pending' | 'failed' | 'disabled';
  created_at: string;
  room_name?: string;
  date?: string;
  heure_debut?: string;
  heure_fin?: string;
}

const titles: Record<string, string> = {
  confirmed: 'Réservation confirmée',
  pending: 'Demande en attente',
  approved: 'Réservation validée',
  rejected: 'Réservation refusée',
  cancelled: 'Réservation annulée',
};

export default function NotificationsPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setNotices((await api.get<Notice[]>('/notifications')).data); }
    catch (err) { setError(errorMessage(err, 'Notifications indisponibles.')); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <AppShell title="Notifications" subtitle="Les nouvelles de vos réservations, au même endroit" actions={<button className="btn" disabled={loading} onClick={() => void load()}>Actualiser</button>}>
      {loading ? <LoadingState label="Chargement de vos notifications…" /> : error ? <p className="card p-6 text-rose-600" role="alert">{error}</p> : !notices.length ? (
        <div className="card p-8 text-center">
          <span className="empty-icon"><Icon name="bell" size={24} /></span>
          <p className="mt-3 font-semibold">Aucune notification pour le moment</p>
          <Link href="/rooms" className="btn btn-primary mt-5">Trouver une salle</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map(n => (
            <article className="card notice-row flex flex-wrap items-center gap-4 p-5" key={n.id}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-600">
                <Icon name="bell" size={18} />
              </span>
              <div className="min-w-0 flex-1 basis-48">
                <h2 className="font-bold">{titles[n.event] || 'Mise à jour de réservation'}</h2>
                <p className="muted text-sm">
                  {n.room_name || 'Réservation'}{n.date ? ' · ' + n.date + ' · ' + n.heure_debut + '–' + n.heure_fin : ''}
                </p>
                <time className="muted text-xs" dateTime={n.created_at}>
                  {new Date(n.created_at + (n.created_at.endsWith('Z') ? '' : 'Z')).toLocaleString('fr-FR')}
                </time>
              </div>
              <span className="chip">{n.delivery_status === 'disabled' ? 'Disponible dans votre espace'
                : n.delivery_status === 'sent' ? 'E-mail envoyé'
                  : n.delivery_status === 'failed' ? 'Échec d’envoi' : 'Envoi en cours'}</span>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
