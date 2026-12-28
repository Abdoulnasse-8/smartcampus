import type { ReactNode } from 'react';
import Icon, { IconName } from './Icon';

export function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{description && <p className="muted mt-1 text-sm">{description}</p>}</div>{action}</div>;
}

export function Metric({ label, value, icon }: { label: string; value: ReactNode; icon: IconName }) {
  return <div className="card metric"><div className="flex items-center justify-between gap-3"><p className="muted text-xs font-semibold">{label}</p><Icon name={icon} size={18} className="text-brand-500" /></div><div className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</div></div>;
}

export function EmptyState({ title, description, icon = 'calendar', action }: { title: string; description?: string; icon?: IconName; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={25} /></span><h3 className="mt-4 text-lg font-semibold">{title}</h3>{description && <p className="muted mx-auto mt-2 max-w-sm text-sm leading-relaxed">{description}</p>}{action && <div className="mt-5">{action}</div>}</div>;
}

export function LoadingState({ label = 'Chargement en cours…' }: { label?: string }) {
  return <div className="card space-y-4 p-6" role="status" aria-live="polite"><p className="muted text-sm">{label}</p><div className="skeleton h-5 w-1/3" /><div className="skeleton h-16" /><div className="skeleton h-16" /></div>;
}
