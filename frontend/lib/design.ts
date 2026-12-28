// Petites fonctions partagées par l'interface

/** Teinte stable (0-360) dérivée d'un texte : une salle garde sa couleur partout. */
export function hueOf(text: string): number {
  // FNV-1a puis étalement par l'angle d'or : des noms proches (B101, B102) donnent des teintes bien distinctes
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return Math.round(((h % 1000) * 137.508) % 360);
}

export function roomGradient(name: string): string {
  const palettes = [
    ['#244f3d', '#3d7056'], ['#575240', '#777051'],
    ['#36535c', '#53737a'], ['#694a3b', '#8b6752'],
  ];
  const [a, b] = palettes[hueOf(name) % palettes.length];
  return `linear-gradient(125deg, ${a}, ${b})`;
}

export function initials(nameOrEmail?: string): string {
  if (!nameOrEmail) return '?';
  const parts = nameOrEmail.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fmtDateLong(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
