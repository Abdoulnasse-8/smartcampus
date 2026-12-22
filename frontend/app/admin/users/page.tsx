'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/Providers';
import { api, currentUser, errorMessage } from '@/lib/api';
import type { User } from '@/lib/types';

type Account = User & { is_active: number };
const roles = { student: 'Étudiant', staff: 'Personnel', admin: 'Administrateur' };

export default function AccountsPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [message, setMessage] = useState('Chargement…');
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<Account[]>('/users').then(({ data }) => {
      setAccounts(data);
      setMessage('');
    }).catch(err => setMessage(errorMessage(err, 'Chargement impossible')));
  }, []);

  async function update(account: Account, changes: Partial<Pick<Account, 'role' | 'is_active'>>) {
    const action = changes.role
      ? 'Attribuer le rôle « ' + roles[changes.role as keyof typeof roles] + ' » à '
      : changes.is_active ? 'Réactiver ' : 'Désactiver ';
    if (!window.confirm(action + account.email + ' ?')) return;
    setSaving(true);
    try {
      const { data } = await api.patch<Account>('/users/' + account.id, changes);
      setAccounts(list => list.map(a => a.id === data.id ? data : a));
      toast.push('success', 'Compte mis à jour');
    } catch (err) { toast.push('error', errorMessage(err, 'Modification impossible')); }
    finally { setSaving(false); }
  }

  const filtered = accounts.filter(a =>
    [a.name, a.email].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <AppShell title="Utilisateurs" subtitle="Gérez les rôles et les accès à SmartCampus">
      {message ? <p role="status">{message}</p> : (
        <section className="card p-5">
          <input type="search" className="surface-2 mb-4 w-full rounded-xl p-3" aria-label="Rechercher un compte"
            placeholder="Nom ou adresse e-mail" value={query} onChange={e => setQuery(e.target.value)} />
          {!filtered.length && <p>Aucun compte trouvé.</p>}
          {filtered.map(a => {
            const self = currentUser()?.id === a.id;
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-4 border-b border-slate-400/20 py-4">
                <div className="mr-auto min-w-0">
                  <strong>{a.name || a.email}{self && ' (vous)'}</strong>
                  <p className="muted break-all text-sm">{a.email}</p>
                </div>
                <span className={a.is_active ? 'text-emerald-600' : 'muted'}>{a.is_active ? 'Actif' : 'Désactivé'}</span>
                <select className="surface-2 rounded-lg p-2" aria-label={'Rôle de ' + a.email}
                  value={a.role} disabled={self || saving} onChange={e => update(a, { role: e.target.value })}>
                  {Object.entries(roles).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
                <button className={'btn btn-sm ' + (a.is_active ? 'btn-danger' : 'btn-primary')}
                  disabled={self || saving} onClick={() => update(a, { is_active: a.is_active ? 0 : 1 })}>
                  {a.is_active ? 'Désactiver' : 'Réactiver'}
                </button>
              </div>
            );
          })}
        </section>
      )}
    </AppShell>
  );
}
