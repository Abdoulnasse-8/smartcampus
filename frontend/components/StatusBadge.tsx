import type { BookingStatus } from '@/lib/types';

const styles: Record<BookingStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: 'En attente', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', dot: 'bg-amber-500' },
  approved: { label: 'Validée', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' },
  rejected: { label: 'Refusée', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300', dot: 'bg-rose-500' },
  cancelled: { label: 'Annulée', cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300', dot: 'bg-slate-400' },
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  const s = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
