'use client';
import Link from 'next/link';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import CampusArt from '@/components/CampusArt';
import Icon from '@/components/Icon';
import {useTheme} from '@/components/Providers';
import {isLoggedIn} from '@/lib/api';
const STEPS = [
 {number:'01',title:'Le bon endroit.',text:'Explorez les salles selon le bâtiment, la capacité et les équipements dont vous avez besoin.',icon:'door'},
 {number:'02',title:'Le bon moment.',text:'Consultez les disponibilités et choisissez le créneau qui s’accorde à votre journée.',icon:'calendar'},
 {number:'03',title:'Et place aux idées.',text:'Retrouvez vos demandes, leur validation et vos prochaines réservations dans votre espace.',icon:'check'},
] as const;
export default function Home() {
 const router=useRouter(); const {theme,toggle}=useTheme();
 useEffect(()=>{if(isLoggedIn()) router.replace('/dashboard');},[router]);
 return <div className="min-h-screen">
 <a href="#contenu" className="sr-only focus:not-sr-only focus:p-4">Aller au contenu</a>
 <header className="hairline mx-auto flex max-w-7xl items-center justify-between gap-4 border-b px-5 py-6 sm:px-10">
 <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight"><Icon name="building" size={23} />SmartCampus<span className="text-brand-500">.</span></Link>
 <nav aria-label="Navigation principale" className="flex items-center gap-3 sm:gap-6"><a href="#comment-ca-marche" className="muted hidden text-sm hover:underline md:block">Comment ça marche</a><button onClick={toggle} className="btn !p-2.5" aria-label="Changer de thème"><Icon name={theme==='dark'?'sun':'moon'} size={17} /></button><Link href="/login" className="text-sm font-semibold hover:underline">Connexion ↗</Link></nav>
 </header>
 <main id="contenu"><section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-24">
 <div className="animate-fade-up"><p className="eyebrow flex items-center gap-3 text-brand-600 dark:text-brand-300"><span className="h-px w-8 bg-current" />Votre campus. Vos possibilités.</p><h1 className="editorial mt-7 text-6xl sm:text-7xl xl:text-8xl">De la place<br />pour vos <em className="text-brand-600 dark:text-brand-300">idées.</em></h1><p className="muted mt-7 max-w-md text-lg leading-relaxed">Le prochain grand projet commence souvent autour d’une table. Trouvez une salle, réservez votre moment et retrouvez-vous.</p><div className="mt-9 flex flex-wrap items-center gap-5"><Link href="/register" className="btn btn-primary !px-6 !py-4">Trouver mon espace <Icon name="arrow" size={18} /></Link><a href="#comment-ca-marche" className="text-sm underline decoration-brand-300 underline-offset-8">Découvrir SmartCampus</a></div><p className="muted mt-7 text-xs">Salles · Calendrier partagé · Suivi des réservations</p></div>
 <div className="animate-fade-up [animation-delay:120ms]"><CampusArt /><p className="muted mt-4 text-right text-xs">Le campus se vit ensemble.</p></div>
 </section>
 <section id="comment-ca-marche" className="hairline mx-auto max-w-7xl border-t px-5 py-14 sm:px-10"><div className="mb-10 flex flex-wrap items-end justify-between gap-4"><h2 className="editorial text-4xl sm:text-5xl">Moins d’organisation.<br />Plus de collaboration.</h2><p className="muted max-w-xs text-sm leading-relaxed">Une réservation claire, du choix de la salle jusqu’au jour du rendez-vous.</p></div><div className="grid gap-5 md:grid-cols-3">{STEPS.map(s=><article key={s.number} className="card card-hover p-7"><div className="flex items-center justify-between"><span className="eyebrow muted">{s.number}</span><Icon name={s.icon} className="text-brand-500" /></div><h3 className="mt-7 text-xl font-semibold tracking-tight">{s.title}</h3><p className="muted mt-3 text-sm leading-relaxed">{s.text}</p></article>)}</div></section>
 </main><footer className="hairline mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t px-5 py-7 text-xs sm:px-10"><span className="font-semibold">SmartCampus · L’espace des possibles.</span><Link href="/login" className="muted hover:underline">Accéder à mon espace ↗</Link></footer>
 </div>;
}
