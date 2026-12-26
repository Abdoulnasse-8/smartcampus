'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/AuthLayout';
import { api, errorMessage } from '@/lib/api';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') || '');
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      router.replace('/login?reset=success');
    } catch (err) {
      setError(errorMessage(err, 'Ce lien est invalide ou a expiré.'));
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="Nouveau mot de passe" subtitle="Choisissez au moins huit caractères">
      {!token ? <p role="alert">Le lien de réinitialisation est incomplet.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <label className="label" htmlFor="password">Nouveau mot de passe</label>
          <input id="password" type="password" minLength={8} required autoComplete="new-password" className="input"
            value={password} onChange={e => setPassword(e.target.value)} />
          <label className="label" htmlFor="confirmation">Confirmer le mot de passe</label>
          <input id="confirmation" type="password" minLength={8} required autoComplete="new-password" className="input"
            value={confirmation} onChange={e => setConfirmation(e.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          <button className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Modification…' : 'Enregistrer le nouveau mot de passe'}
          </button>
        </form>
      )}
      <Link href="/login" className="mt-5 block text-center text-sm font-semibold text-brand-600">Retour à la connexion</Link>
    </AuthLayout>
  );
}
