'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, errorMessage, saveSession } from '@/lib/api';
import type { LoginResponse } from '@/lib/types';

const input =
  'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', form);
      const { data } = await api.post<LoginResponse>('/auth/login', {
        email: form.email,
        password: form.password,
      });
      saveSession(data.token, JSON.stringify(data.user));
      router.push('/dashboard');
    } catch (err) {
      setError(errorMessage(err, 'Inscription impossible, réessayez.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-indigo-600">Créer un compte</h1>
        <p className="mt-1 text-sm text-slate-500">Rejoignez SmartCampus</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700">Nom complet</label>
            <input id="name" required minLength={2} className={input} value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email</label>
            <input id="email" type="email" required className={input} value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Mot de passe (8 caractères minimum)
            </label>
            <input id="password" type="password" required minLength={8} className={input} value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>

          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

          <button type="submit" disabled={loading}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {loading ? 'Création…' : "S'inscrire"}
          </button>
        </form>

        <p className="mt-4 text-sm text-slate-600">
          Déjà inscrit ?{' '}
          <a href="/login" className="font-medium text-indigo-600 hover:underline">Se connecter</a>
        </p>
      </div>
    </main>
  );
}
