'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Blobs } from '@/components/AuthLayout';
import Icon, { IconName } from '@/components/Icon';
import { useTheme } from '@/components/Providers';
import { isLoggedIn } from '@/lib/api';

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'search', title: 'Trouvez une salle libre', text: 'Filtrez par date, créneau, capacité et bâtiment. Le résultat est instantané.' },
  { icon: 'shield', title: 'Zéro double réservation', text: 'Le serveur vérifie chaque créneau : deux personnes ne peuvent jamais réserver la même salle.' },
  { icon: 'calendar', title: 'Calendrier vivant', text: 'Vue semaine et mois de toutes les occupations, vos réservations en couleur.' },
  { icon: 'check', title: 'Validation intégrée', text: 'Les salles sensibles passent par un administrateur, avec suivi des statuts.' },
];

const DEMO_SLOTS = [
  { room: 'Amphi A', time: '08:00 – 10:00', who: 'Cours L3', hue: 262 },
  { room: 'B101', time: '10:00 – 12:00', who: 'TP Réseaux', hue: 190 },
  { room: 'Labo Info', time: '14:00 – 16:00', who: 'Soutenance', hue: 330 },
];

export default function Home() {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [slot, setSlot] = useState(0);

  useEffect(() => {
    if (isLoggedIn()) router.replace('/dashboard');
  }, [router]);
  useEffect(() => {
    const t = setInterval(() => setSlot((s) => (s + 1) % DEMO_SLOTS.length), 2400);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <Blobs />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <span className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-brand-500/40"><Icon name="sparkles" size={18} /></span>
          SmartCampus
        </span>
        <div className="flex items-center gap-2">
          <button onClick={toggle} className="btn btn-sm !p-2.5" aria-label="Changer de thème"><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} /></button>
          <Link href="/login" className="btn btn-sm">Connexion</Link>
          <Link href="/register" className="btn btn-sm btn-primary">Commencer</Link>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-2 lg:pt-20">
        <div className="animate-fade-up">
          <span className="chip !bg-brand-500/12 !text-brand-600 dark:!text-brand-300"><Icon name="sparkles" size={12} /> Réservation de salles universitaires</span>
          <h1 className="mt-5 text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            Fini les salles <span className="gradient-text">introuvables</span>.
          </h1>
          <p className="muted mt-5 max-w-lg text-lg">
            Cherchez, réservez et gérez les salles du campus en quelques secondes, avec un calendrier partagé et zéro conflit.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn btn-primary !px-6 !py-3.5 !text-base">Créer un compte <Icon name="arrow" size={18} /></Link>
            <Link href="/login" className="btn !px-6 !py-3.5 !text-base">J&apos;ai déjà un compte</Link>
          </div>
          <p className="muted mt-5 text-xs">Astuce : une fois connecté, <kbd className="chip">Ctrl K</kbd> ouvre la palette de commandes.</p>
        </div>

        {/* Maquette animée */}
        <div className="relative mx-auto w-full max-w-md animate-fade-up [animation-delay:150ms]">
          <div className="glass rounded-3xl p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-bold">Aujourd&apos;hui</p>
              <span className="chip !bg-emerald-500/15 !text-emerald-600 dark:!text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> en direct</span>
            </div>
            <div className="space-y-3">
              {DEMO_SLOTS.map((s, i) => (
                <div key={s.room}
                  className={`flex items-center gap-3 rounded-2xl border p-3.5 transition-all duration-500 ${i === slot ? 'scale-[1.03] border-brand-400 bg-[var(--surface)] shadow-lg' : 'hairline opacity-60'}`}>
                  <span className="grid h-11 w-11 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, hsl(${s.hue} 80% 58%), hsl(${s.hue + 48} 85% 52%))` }}>
                    <Icon name="door" />
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold">{s.room}</p>
                    <p className="muted text-xs">{s.who}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{s.time}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-gradient-to-r from-brand-500 to-fuchsia-500 p-3.5 text-center text-sm font-bold text-white">+ Réserver un créneau</div>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden animate-float rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-xl sm:block">✓ Aucun conflit</div>
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-5 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="card card-hover animate-fade-up p-5" style={{ animationDelay: `${i * 90}ms` }}>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/12 text-brand-600 dark:text-brand-300"><Icon name={f.icon} /></span>
              <h3 className="mt-4 font-bold">{f.title}</h3>
              <p className="muted mt-1.5 text-sm leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
