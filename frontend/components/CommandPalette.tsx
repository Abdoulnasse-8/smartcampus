'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon, { IconName } from '@/components/Icon';
import { useTheme } from '@/components/Providers';
import { logout } from '@/lib/api';

interface Cmd { id: string; label: string; hint: string; icon: IconName; run: () => void; admin?: boolean }

/** Palette de commandes (Ctrl/⌘ + K) : navigation et actions au clavier. */
export default function CommandPalette({ open, onClose, isAdmin }: { open: boolean; onClose: () => void; isAdmin: boolean }) {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: Cmd[] = useMemo(() => {
    const go = (href: string) => () => router.push(href);
    return [
      { id: 'dash', label: 'Tableau de bord', hint: 'Aller à', icon: 'home', run: go('/dashboard') },
      { id: 'rooms', label: 'Salles & réservation', hint: 'Aller à', icon: 'door', run: go('/rooms') },
      { id: 'book', label: 'Nouvelle réservation', hint: 'Action', icon: 'plus', run: go('/rooms') },
      { id: 'cal', label: 'Calendrier', hint: 'Aller à', icon: 'calendar', run: go('/calendar') },
      { id: 'profile', label: 'Mon profil', hint: 'Aller à', icon: 'user', run: go('/profile') },
      { id: 'adminrooms', label: 'Administration des salles', hint: 'Admin', icon: 'building', run: go('/admin/rooms'), admin: true },
      { id: 'adminbook', label: 'Validation des réservations', hint: 'Admin', icon: 'shield', run: go('/admin/bookings'), admin: true },
      { id: 'theme', label: theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre', hint: 'Apparence', icon: theme === 'dark' ? 'sun' : 'moon', run: toggle },
      { id: 'logout', label: 'Se déconnecter', hint: 'Compte', icon: 'logout', run: () => { logout(); router.push('/login'); } },
    ].filter((c) => !c.admin || isAdmin) as Cmd[];
  }, [router, theme, toggle, isAdmin]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? commands.filter((c) => c.label.toLowerCase().includes(s) || c.hint.toLowerCase().includes(s)) : commands;
  }, [q, commands]);

  useEffect(() => {
    if (open) { setQ(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 30); }
  }, [open]);
  useEffect(() => setIdx(0), [q]);

  if (!open) return null;

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && results[idx]) { results[idx].run(); onClose(); }
    else if (e.key === 'Escape') onClose();
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-slate-950/50 px-4 pt-[14vh] backdrop-blur-sm" onClick={onClose}>
      <div className="card w-full max-w-lg animate-pop overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Palette de commandes">
        <div className="hairline flex items-center gap-3 border-b px-4 py-3">
          <Icon name="search" className="muted" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Que voulez-vous faire ?" className="w-full bg-transparent text-sm outline-none" />
          <kbd className="chip">Échap</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 && <li className="muted px-3 py-6 text-center text-sm">Aucun résultat</li>}
          {results.map((c, i) => (
            <li key={c.id}>
              <button
                onMouseEnter={() => setIdx(i)}
                onClick={() => { c.run(); onClose(); }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${i === idx ? 'bg-brand-500 text-white' : ''}`}
              >
                <Icon name={c.icon} />
                <span className="flex-1 font-medium">{c.label}</span>
                <span className={`text-xs ${i === idx ? 'text-white/80' : 'muted'}`}>{c.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
