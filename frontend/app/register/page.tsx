'use client';

import Link from 'next/link';
import { FormEvent, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/AuthLayout';
import Icon from '@/components/Icon';
import { useToast } from '@/components/Providers';
import { api, errorMessage, saveSession } from '@/lib/api';
import type { LoginResponse } from '@/lib/types';

/** Force du mot de passe : 0 à 4 */
function strength(p: string): number {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++;
  return s;
}
const LABELS = ['Trop court', 'Faible', 'Correct', 'Bon', 'Excellent'];
const COLORS = ['bg-slate-300', 'bg-rose-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500'];

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const score = useMemo(() => strength(form.password), [form.password]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', form);
      const { data } = await api.post<LoginResponse>('/auth/login', { email: form.email, password: form.password });
      saveSession(data.token, JSON.stringify(data.user));
      toast.push('success', 'Compte créé, bienvenue sur SmartCampus !');
      router.push('/dashboard');
    } catch (err) {
      setError(errorMessage(err, 'Inscription impossible, réessayez.'));
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Créer votre compte" subtitle="Quelques secondes pour rejoindre le campus">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="label">Nom complet</label>
          <input id="name" required minLength={2} autoComplete="name" className="input" placeholder="Prénom Nom"
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" className="input" placeholder="prenom.nom@campus.fr"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label htmlFor="password" className="label">Mot de passe</label>
          <input id="password" type="password" required minLength={8} autoComplete="new-password" className="input" placeholder="8 caractères minimum"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="mt-2 flex items-center gap-2">
            <div className="flex flex-1 gap-1">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= score ? COLORS[score] : 'surface-2'}`} />
              ))}
            </div>
            <span className="muted w-16 text-right text-xs">{form.password ? LABELS[score] : ''}</span>
          </div>
        </div>
        {error && <p role="alert" className="animate-pop rounded-lg bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>}
        <button type="submit" disabled={loading} className="btn btn-primary w-full !py-3">
          {loading ? 'Création…' : <>Créer mon compte <Icon name="arrow" size={16} /></>}
        </button>
      </form>
      <p className="muted mt-6 text-center text-sm">
        Déjà inscrit ?{' '}
        <Link href="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">Se connecter</Link>
      </p>
    </AuthLayout>
  );
}
