'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';

type Result = { state: 'loading' | 'success' | 'error'; message: string };

export default function CheckInPage() {
  const [result, setResult] = useState<Result>({ state: 'loading', message: 'Vérification du QR…' });

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    window.history.replaceState({}, '', '/check-in');
    if (!token) {
      setResult({ state: 'error', message: 'Le lien QR ne contient aucun jeton.' });
      return;
    }
    api.post('/bookings/check-in', { token })
      .then(({ data }) => setResult({ state: 'success', message: data.message }))
      .catch((error: { response?: { data?: { error?: string } } }) => setResult({
        state: 'error', message: error.response?.data?.error || 'Connecte-toi avec un compte personnel puis rescane le QR.',
      }));
  }, []);

  return (
    <AppShell title="Confirmer une arrivée" subtitle="Validation d’arrivée par un membre du personnel">
      <div className={`card mx-auto max-w-xl p-8 text-center ${result.state === 'success' ? 'border-emerald-500/40' : ''}`}>
        <span className="empty-icon mb-5"><Icon name={result.state === 'success' ? 'check' : result.state === 'error' ? 'x' : 'clock'} size={26} /></span>
        <p role={result.state === 'error' ? 'alert' : 'status'} className="text-lg font-bold">{result.message}</p>
        {result.state === 'loading' && <p className="muted mt-2 text-sm">Le QR est vérifié auprès de SmartCampus.</p>}
        {result.state !== 'loading' && <Link href="/dashboard" className="btn mt-6">Retour à mon espace</Link>}
      </div>
    </AppShell>
  );
}
