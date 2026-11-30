import Link from 'next/link';
import Icon from '@/components/Icon';

export function Blobs() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -left-20 -top-24 h-96 w-96 animate-float rounded-full bg-brand-500/40 blur-3xl" />
      <div className="absolute -bottom-32 right-0 h-[28rem] w-[28rem] animate-float rounded-full bg-fuchsia-500/30 blur-3xl [animation-delay:-3s]" />
      <div className="absolute left-1/3 top-1/2 h-72 w-72 animate-float rounded-full bg-sky-400/25 blur-3xl [animation-delay:-6s]" />
    </div>
  );
}

const POINTS = [
  'Salles libres en temps réel, créneau par créneau',
  'Aucun conflit : la double réservation est impossible',
  'Calendrier, validation et historique intégrés',
];

export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-violet-700 to-fuchsia-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Blobs />
        <Link href="/" className="relative flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 backdrop-blur"><Icon name="sparkles" size={20} /></span>
          SmartCampus
        </Link>
        <div className="relative animate-fade-up">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Votre salle,<br />réservée en <span className="underline decoration-fuchsia-300 decoration-4 underline-offset-8">dix secondes</span>.</h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-white/90">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/20"><Icon name="check" size={14} /></span>{p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/60">Projet universitaire · Node.js · Next.js · Docker · Kubernetes · Jenkins</p>
      </section>

      <section className="relative flex items-center justify-center px-5 py-12">
        <div className="absolute inset-0 -z-10 lg:hidden"><Blobs /></div>
        <div className="card w-full max-w-md animate-pop p-8 sm:p-10">
          <Link href="/" className="mb-6 flex items-center gap-2 text-lg font-extrabold tracking-tight lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-fuchsia-500 text-white"><Icon name="sparkles" size={16} /></span>
            SmartCampus
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className="muted mt-1 text-sm">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </section>
    </main>
  );
}
