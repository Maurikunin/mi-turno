import { ONLINE_PERM } from './availability';

export const publicStaff = (s) => {
  const [a, b] = String(s.name || '').split(' ');
  return { id: s.id, name: a + (b ? ' ' + b[0] + '.' : ''), color: s.color, hours: s.hours, services: s.services || [] };
};
export const isPublicStaff = (s) => (s.perms || []).includes(ONLINE_PERM);
export const publicService = (s) => ({ id: s.id, name: s.name, price: +s.price || 0, dur: +s.dur || 0, desc: s.desc || '', mode: s.mode || 'Presencial', staff: s.staff || [], order: s.order ?? 0 });
export const cleanText = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
export const isTime = (v) => /^\d{1,2}:\d{2}$/.test(String(v));
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPH[b % ALPH.length]).join('');
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const stamp = (tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};
