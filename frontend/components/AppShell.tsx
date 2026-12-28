'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon, { IconName } from '@/components/Icon';
import CommandPalette from '@/components/CommandPalette';
import { useTheme } from '@/components/Providers';
import { currentUser, logout } from '@/lib/api';
import { initials, hueOf } from '@/lib/design';

interface NavItem { href: string; label: string; icon: IconName }

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Tableau de bord', icon: 'home' },
  { href: '/rooms', label: 'Salles', icon: 'door' },
  { href: '/calendar', label: 'Calendrier', icon: 'calendar' },
  { href: '/notifications', label: 'Notifications', icon: 'bell' },
  { href: '/profile', label: 'Profil', icon: 'user' },
];
const ADMIN_NAV: NavItem[] = [
  { href: '/admin/users', label: 'Utilisateurs', icon: 'users' },
  { href: '/admin/stats', label: 'Statistiques', icon: 'calendar' },
  { href: '/admin/rooms', label: 'Gérer les salles', icon: 'building' },
  { href: '/admin/bookings', label: 'Validation', icon: 'shield' },
];

export default function AppShell({
  title, subtitle, actions, children,
}: { title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [user, setUser] = useState<{ name?: string; email?: string; role?: string } | null>(null);
  const [palette, setPalette] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  useEffect(() => setMobileMenu(false), [pathname]);

  useEffect(() => setUser(currentUser()), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isAdmin = user?.role === 'admin';
  const items = isAdmin ? [...NAV, ...ADMIN_NAV] : NAV;
  const display = user?.name || user?.email || '';
  const hue = hueOf(display);

  const link = (n: NavItem) => {
    const active = pathname === n.href;
    return (
      <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
          active ? 'bg-brand-500/12 text-brand-600 dark:text-brand-300' : 'muted hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
        }`}>
        <span className={`grid h-8 w-8 place-items-center rounded-lg transition ${active ? 'bg-brand-500 text-white shadow-md shadow-brand-500/40' : 'surface-2 group-hover:scale-105'}`}>
          <Icon name={n.icon} size={17} />
        </span>
        {n.label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Barre latérale (bureau) */}
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto p-4 lg:flex">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2.5 px-1">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white shadow-sm">
            <Icon name="sparkles" size={18} />
          </span>
          <span className="text-lg font-extrabold tracking-tight">Smart<span className="gradient-text">Campus</span></span>
        </Link>
        <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-1">
          <p className="eyebrow muted mb-3 px-3">Mon campus</p>
          {NAV.map(link)}
          {isAdmin && <p className="muted mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-widest">Administration</p>}
          {isAdmin && ADMIN_NAV.map(link)}
        </nav>
        <button onClick={() => setPalette(true)} className="btn mb-3 justify-between !font-medium muted">
          <span className="flex items-center gap-2"><Icon name="search" size={15} /> Rechercher…</span>
          <kbd className="chip">Ctrl K</kbd>
        </button>
        <div className="hairline flex items-center gap-3 border-t pt-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
            style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 55%), hsl(${(hue + 50) % 360} 80% 50%))` }}>
            {initials(display)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name || 'Utilisateur'}</p>
            <p className="muted truncate text-xs">{user?.role === 'admin' ? 'Administration' : user?.role === 'staff' ? 'Personnel' : 'Étudiant'}</p>
          </div>
          <button onClick={toggle} className="btn btn-sm !p-2" title="Changer de thème" aria-label="Changer de thème">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
          </button>
          <button onClick={() => { logout(); router.push('/login'); }} className="btn btn-sm !p-2" title="Déconnexion" aria-label="Déconnexion">
            <Icon name="logout" size={15} />
          </button>
        </div>
      </aside>

      {/* Barre du haut (mobile) */}
      <header className="glass sticky top-0 z-20 flex items-center justify-between px-4 py-3 lg:hidden">
        <span className="text-base font-extrabold tracking-tight">Smart<span className="gradient-text">Campus</span></span>
        <div className="flex gap-2">
          <button onClick={() => setMobileMenu(v => !v)} className="btn btn-sm" aria-expanded={mobileMenu} aria-controls="mobile-menu">Menu</button>
          <button onClick={() => setPalette(true)} className="btn btn-sm !p-2" aria-label="Rechercher"><Icon name="search" size={16} /></button>
          <button onClick={toggle} className="btn btn-sm !p-2" aria-label="Changer de thème"><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /></button>
        </div>
      </header>

      {mobileMenu && <nav id="mobile-menu" aria-label="Menu du compte" className="card mx-4 mt-3 p-4 lg:hidden">
        <p className="eyebrow muted mb-3">{isAdmin ? 'Administration' : 'Mon compte'}</p>
        {isAdmin && ADMIN_NAV.map(link)}
        <button className="btn mt-3 w-full" onClick={() => { logout(); router.push('/login'); }}><Icon name="logout" size={16} /> Se déconnecter</button>
      </nav>}
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 lg:px-8 lg:pb-12 lg:pt-8">
        <div className="workspace-header flex flex-wrap items-end justify-between gap-4 animate-fade-up">
          <div>
            <p className="eyebrow muted mb-3">{pathname.startsWith('/admin') ? 'Administration / Campus' : 'Mon espace / Campus'}</p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
            {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
          </div>
          {actions}
        </div>
        {children}
      </main>

      {/* Navigation basse (mobile) */}
      <nav aria-label="Navigation mobile" className="glass fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-2xl p-1.5 shadow-xl lg:hidden">
        {items.slice(0, 5).map((n) => {
          const active = pathname === n.href;
          return (
            <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-semibold transition ${active ? 'bg-brand-500 text-white' : 'muted'}`}>
              <Icon name={n.icon} size={19} />
              {n.label.split(' ')[0]}
            </Link>
          );
        })}
      </nav>

      <CommandPalette open={palette} onClose={() => setPalette(false)} isAdmin={isAdmin} />
    </div>
  );
}
