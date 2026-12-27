import Link from 'next/link';
import Icon from './Icon';
import CampusArt from './CampusArt';
export default function AuthLayout({title, subtitle, children}: {title:string; subtitle:string; children:React.ReactNode}) {
  return <main className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
    <section className="auth-story hidden flex-col justify-between p-10 xl:p-16 lg:flex">
      <Link href="/" className="flex items-center gap-3 text-xl font-semibold"><Icon name="building" />SmartCampus.</Link>
      <div className="my-10"><p className="eyebrow text-brand-200">La vie du campus, simplement</p><h2 className="editorial mt-5 text-5xl xl:text-6xl">Vos idées méritent<br />leur place.</h2><CampusArt /><p className="max-w-sm leading-relaxed text-brand-100">Un travail de groupe, un cours, un projet qui prend forme. Trouvez l’espace pour le faire avancer.</p></div>
      <p className="text-xs text-brand-200">Des espaces partagés. Des journées mieux organisées.</p>
    </section>
    <section className="flex min-h-screen flex-col px-6 py-8 sm:px-12">
      <Link href="/" className="muted self-start text-sm hover:underline">← Retour au campus</Link>
      <div className="mx-auto my-auto w-full max-w-sm py-12 animate-fade-up"><p className="eyebrow mb-5 text-brand-600 dark:text-brand-300">Votre espace SmartCampus</p><h1 className="editorial text-4xl sm:text-5xl">{title}</h1><p className="muted mt-4 text-sm leading-relaxed">{subtitle}</p><div className="mt-9">{children}</div></div>
      <p className="muted text-center text-xs">À chaque projet, le bon espace.</p>
    </section>
  </main>;
}
