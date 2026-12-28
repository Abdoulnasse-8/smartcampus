'use client';

import Icon from '@/components/Icon';
import type { Room } from '@/lib/types';

export default function RoomCard({
  room, selected, onSelect, free, index = 0,
}: { room: Room; selected?: boolean; onSelect?: () => void; free?: boolean; index?: number }) {
  return (
    <button
      type="button" onClick={onSelect} aria-pressed={Boolean(selected)}
      style={{ animationDelay: `${index * 55}ms` }}
      className={`room-select card card-hover animate-fade-up w-full overflow-hidden text-left ${selected ? '!border-brand-500 ring-4 ring-brand-500/20' : ''}`}
    >
      <div className="relative flex h-36 items-end justify-between bg-cover bg-center p-3 text-white" style={{ backgroundImage: `linear-gradient(0deg, rgb(15 30 27 / 65%), rgb(15 30 27 / 4%)), url(/rooms/${["classroom", "collaboration", "computer-lab", "meeting", "library", "seminar"][Math.abs(room.id) % 6]}.webp)` }}>
        <div className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(90deg,transparent,transparent_28px,white_29px,transparent_30px)]" />
        <Icon name="door" size={26} className="relative opacity-90" />
        <span className="relative flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-1 text-xs font-bold backdrop-blur">
          <Icon name="users" size={13} /> {room.capacity}
        </span>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold leading-tight">{room.name}</h3>
          {free && <span className="chip !bg-emerald-500/15 !text-emerald-600 dark:!text-emerald-300">Libre</span>}
          {Boolean(room.requires_approval) && <span className="chip !bg-amber-500/15 !text-amber-700 dark:!text-amber-300">Validation</span>}
        </div>
        <p className="muted mt-1 flex items-center gap-1.5 text-xs">
          <Icon name="building" size={13} /> {room.building ?? 'Campus'}{room.floor != null ? ` · étage ${room.floor}` : ''}
        </p>
      </div>
    </button>
  );
}
