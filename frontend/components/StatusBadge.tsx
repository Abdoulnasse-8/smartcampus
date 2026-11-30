import type { BookingStatus } from '@/lib/types';

const styles: Record<BookingStatus, { label: string; cls: string }> = {
  pending: { label: 'En attente', cls: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Validée', cls: 'bg-green-50 text-green-700' },
  rejected: { label: 'Refusée', cls: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Annulée', cls: 'bg-slate-100 text-slate-500' },
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  const s = styles[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}
