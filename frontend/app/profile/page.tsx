'use client';

import { FormEvent, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/Providers';
import { api, errorMessage } from '@/lib/api';
import { hueOf, initials } from '@/lib/design';
import type { Profile } from '@/lib/types';

export default function ProfilePage() {
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<Profile>('/users/me')
      .then(({ data }) => { setProfile(data); setForm({ name: data.name, email: data.email, password: '' }); })
      .catch(() => toast.push('error', 'Impossible de charger votre profil'));
  }, [toast]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const body: Record<string, string> = { name: form.name, email: form.email };
    if (form.password) body.password = form.password;
    try {
      const { data } = await api.put<Profile>('/users/me', body);
      setProfile(data);
      setForm({ name: data.name, email: data.email, password: '' });
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...stored, name: data.name, email: data.email }));
      toast.push('success', 'Profil mis à jour');
    } catch (err) {
      toast.push('error', errorMessage(err, 'Mise à jour impossible'));
    } finally { setSaving(false); }
  }

  const hue = hueOf(profile?.email ?? '');
  const label = profile?.role === 'admin' ? 'Administrateur' : profile?.role === 'staff' ? 'Personnel' : 'Étudiant';

  return (
    <AppShell title="Mon profil" subtitle="Vos informations personnelles et votre sécurité">
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <div className="card animate-pop p-6 text-center">
          <span className="mx-auto grid h-24 w-24 place-items-center rounded-full text-3xl font-black text-white shadow-xl"
            style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 55%), hsl(${(hue + 60) % 360} 80% 50%))` }}>
            {initials(profile?.name || profile?.email)}
          </span>
          <p className="mt-4 text-lg font-extrabold">{profile?.name || '…'}</p>
          <p className="muted truncate text-sm">{profile?.email}</p>
          <span className="chip mt-3 !bg-brand-500/12 !text-brand-600 dark:!text-brand-300">{label}</span>
        </div>
        <form onSubmit={handleSubmit} className="card animate-fade-up space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className="label">Nom</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          </div>
          <div><label className="label">Nouveau mot de passe (laisser vide pour ne pas changer)</label>
            <input type="password" minLength={8} className="input" placeholder="8 caractères minimum" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
        </form>
      </div>
    </AppShell>
  );
}
