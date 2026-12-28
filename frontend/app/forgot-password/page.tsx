'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import AuthLayout from '@/components/AuthLayout';
import { api, errorMessage } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err, 'La demande n’a pas pu être envoyée.'));
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="Mot de passe oublié" subtitle="Recevez un lien sécurisé pour choisir un nouveau mot de passe">
      {sent ? (
        <div role="status" className="card p-5 text-sm">
          Si un compte correspond à cette adresse, un lien de réinitialisation sera envoyé. Pensez à vérifier vos courriers indésirables.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="label" htmlFor="email">Adresse e-mail</label>
          <input id="email" type="email" required autoComplete="email" className="input"
            value={email} onChange={e => setEmail(e.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          <button className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Envoi…' : 'Envoyer le lien'}
          </button>
        </form>
      )}
      <Link href="/login" className="mt-5 block text-center text-sm font-semibold text-brand-600">Retour à la connexion</Link>
    </AuthLayout>
  );
}
