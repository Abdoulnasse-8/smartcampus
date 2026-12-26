'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/AuthLayout';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import { api, errorMessage, saveSession } from '@/lib/api';
import type { LoginResponse } from '@/lib/types';

const DEMOS = [
  { label: 'Étudiant', email: 'etudiant@smartcampus.com' },
  { label: 'Admin', email: 'admin@smartcampus.com' },
];

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password });
      saveSession(data.token, JSON.stringify(data.user));
      toast.push('success', `Bon retour${data.user.name ? `, ${data.user.name.split(' ')[0]}` : ''} !`);
      router.push('/dashboard');
    } catch (err) {
      setError(errorMessage(err, 'Connexion impossible, réessayez.'));
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Content de vous revoir" subtitle="Connectez-vous pour réserver vos salles">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input" placeholder="prenom.nom@campus.fr"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">Mot de passe</label>
          <input id="password" type="password" required autoComplete="current-password" className="input" placeholder="••••••••"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="animate-pop rounded-lg bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>}
        <button type="submit" disabled={loading} className="btn btn-primary w-full !py-3">
          {loading ? 'Connexion…' : <>Se connecter <Icon name="arrow" size={16} /></>}
        </button>
      </form>


      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
          Mot de passe oublié ?
        </Link>
      </p>
      <div className="mt-6 rounded-xl surface-2 p-3.5">
        <p className="muted mb-2 text-xs font-semibold uppercase tracking-wider">Comptes de démonstration</p>
        <div className="flex gap-2">
          {DEMOS.map((d) => (
            <button key={d.email} type="button" className="btn btn-sm flex-1"
              onClick={() => { setEmail(d.email); setPassword('password123'); }}>
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <p className="muted mt-6 text-center text-sm">
        Pas encore de compte ?{' '}
        <Link href="/register" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">Créer un compte</Link>
      </p>
    </AuthLayout>
  );
}
