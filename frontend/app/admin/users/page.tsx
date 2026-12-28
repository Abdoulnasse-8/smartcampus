'use client';

import { useEffect, useState } from 'react';
import { Metric, SectionHeading, EmptyState, LoadingState } from '@/components/PageElements';
import { initials } from '@/lib/design';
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
  const [roleFilter, setRoleFilter] = useState('');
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
    (!roleFilter || a.role === roleFilter) && [a.name, a.email].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <AppShell title="Utilisateurs" subtitle="Gérez les rôles et les accès à SmartCampus">
      {message === 'Chargement…' ? <LoadingState label="Chargement des membres…" /> : message ? <p className="card p-6" role="alert">{message}</p> : (
        <>
        <div className="grid gap-4 sm:grid-cols-3">
          <Metric label="Comptes" value={accounts.length} icon="users" />
          <Metric label="Accès actifs" value={accounts.filter(a => a.is_active).length} icon="check" />
          <Metric label="Administrateurs" value={accounts.filter(a => a.role === 'admin').length} icon="shield" />
        </div>
        <SectionHeading title="La communauté du campus" description="Retrouvez un membre et gérez ses autorisations." />
        <section className="card p-5">
          <div className="mb-4 flex flex-wrap gap-3">
          <select aria-label="Filtrer par rôle" className="input sm:!w-auto" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="">Tous les rôles</option>{Object.entries(roles).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input type="search" className="input min-w-0 sm:flex-1" aria-label="Rechercher un compte"
            placeholder="Nom ou adresse e-mail" value={query} onChange={e => setQuery(e.target.value)} /></div>
          <p className="muted text-xs" role="status">{filtered.length} résultat(s)</p>
          {!filtered.length && <EmptyState icon="search" title="Aucun membre trouvé" description="Essayez un autre nom ou modifiez le rôle sélectionné." />}
          {filtered.map(a => {
            const self = currentUser()?.id === a.id;
            return (
              <div key={a.id} className="account-row">
                <span className="account-avatar" aria-hidden="true">{initials(a.name || a.email)}</span><div className="mr-auto min-w-0 flex-1 basis-40">
                  <strong>{a.name || a.email}{self && ' (vous)'}</strong>
                  <p className="muted break-all text-sm">{a.email}</p>
                </div>
                <span className={a.is_active ? 'chip !text-brand-600 dark:!text-brand-300' : 'chip'}>{a.is_active ? 'Actif' : 'Désactivé'}</span>
                <select className="input !w-auto max-w-full" aria-label={'Rôle de ' + a.email}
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
        </section></>
      )}
    </AppShell>
  );
}
