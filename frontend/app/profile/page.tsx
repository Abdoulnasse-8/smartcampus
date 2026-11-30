'use client';

import { FormEvent, useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { api, errorMessage } from '@/lib/api';
import type { Profile } from '@/lib/types';

const input = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm';

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Profile>('/users/me')
      .then(({ data }) => {
        setProfile(data);
        setForm({ name: data.name, email: data.email, password: '' });
      })
      .catch(() => setError('Impossible de charger votre profil'));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    setError('');
    const body: Record<string, string> = { name: form.name, email: form.email };
    if (form.password) body.password = form.password;
    try {
      const { data } = await api.put<Profile>('/users/me', body);
      setProfile(data);
      setForm({ name: data.name, email: data.email, password: '' });
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...stored, name: data.name, email: data.email }));
      setMessage('Profil mis à jour');
    } catch (err) {
      setError(errorMessage(err, 'Mise à jour impossible'));
    }
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="text-xl font-bold text-slate-900">Mon profil</h1>
        {profile && (
          <p className="mt-1 text-sm text-slate-500">
            Rôle : <span className="font-medium">{profile.role}</span>
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <div>
            <label className="block text-sm font-medium text-slate-700">Nom</label>
            <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input type="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Nouveau mot de passe (optionnel)</label>
            <input type="password" minLength={8} className={input} value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {message && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
          <button type="submit" className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Enregistrer
          </button>
        </form>
      </main>
    </>
  );
}
