const pad = (n: number) => String(n).padStart(2, '0');

/** yyyy-mm-dd no fuso local */
export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const today = (): string => toDateInput(new Date());

export function addDays(days: number, from: Date = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return toDateInput(d);
}
export function addDaysIso(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function parseDateOnly(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** dd/mm/aaaa a partir de yyyy-mm-dd ou ISO */
export function formatDate(s?: string): string {
  if (!s) return '—';
  const d = s.length === 10 ? parseDateOnly(s) : new Date(s);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}
export function formatDateTime(s?: string): string {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}
export function formatTimeShort(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
export function dayParts(s: string): { day: string; month: string; weekday: string } {
  const d = parseDateOnly(s);
  return {
    day: pad(d.getDate()),
    month: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
    weekday: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
  };
}
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  return formatDate(iso);
}
export function ageFromBirth(birth: string): number {
  const b = parseDateOnly(birth);
  const t = new Date();
  let age = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
  return age;
}
export function isPastDate(s: string): boolean {
  return s < today();
}
export function inRange(iso: string, from?: string, to?: string): boolean {
  const day = toDateInput(new Date(iso));
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}
