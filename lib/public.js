import { ONLINE_PERM } from './availability';

export const publicStaff = (s) => {
  const display = s.publicName || (() => { const [a, b] = String(s.name || '').split(' '); return a + (b ? ' ' + b[0] + '.' : ''); })();
  const prices = Object.fromEntries(Object.entries(s.svcCfg || {}).filter(([, v]) => v?.price !== undefined && v.price !== '').map(([k, v]) => [k, +v.price]));
  return { id: s.id, name: display, color: s.color, photo: s.photo || '', hours: s.hours, storeId: s.storeId || '', prices };
};
export const isPublicStaff = (s) => (s.perms || []).includes(ONLINE_PERM) && s.active !== false;
export const publicService = (s) => ({
  id: s.id, name: s.name, price: +s.price || 0, priceTBD: !!s.priceTBD, dur: +s.dur || 0, desc: s.desc || '', mode: s.mode || 'Presencial',
  type: s.type || 'Regular', freq: +s.freq || 0, reps: +s.reps || 0, staff: s.staff || [], order: s.order ?? 0,
  images: (s.images || []).filter((u) => /^https:\/\//.test(u)).slice(0, 3), deposit: +s.deposit || 0,
});
export const cleanText = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
export const isTime = (v) => /^\d{1,2}:\d{2}$/.test(String(v));
export const normTime = (v) => String(v).replace(/^0(\d)/, '$1');
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPH[b % ALPH.length]).join('');
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const stamp = (tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${(+p.hour) % 24}:${p.minute}`;
};
/** Política de reservas con valores por defecto. */
export const policy = (c) => ({
  requireAuth: !!c.requireAuth, requireDni: !!c.requireDni, showPrices: c.showPrices !== false,
  maxDays: +c.maxDays || 60, minAdvanceHours: c.minAdvanceHours ?? 1, cancelHours: +c.cancelHours || 0,
  maxReschedules: c.maxReschedules ?? 2, rescheduleHours: +c.rescheduleHours || 0, terms: (c.terms || []).filter(Boolean).slice(0, 5),
});
const DNL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DEFAULT_DEPOSIT_MSG = 'Hola {nombre}! Para confirmar tu turno de {servicio} del {fecha} a las {hora} necesitamos una seña de {monto}.\nTransferí a:\n{datos}\nY mandanos el comprobante por WhatsApp. ¡Gracias!';
/** Mensaje de seña configurable. Variables: {nombre} {monto} {servicio} {fecha} {hora} {datos} {negocio} */
export function fillDeposit(cfg, v) {
  const [y, m, d] = String(v.fecha || '').split('-').map(Number);
  const fecha = y ? `${DNL[(new Date(y, m - 1, d).getDay() + 6) % 7]} ${d}/${m}` : '';
  return String(cfg.depositMessage || DEFAULT_DEPOSIT_MSG)
    .replace(/\{nombre\}/g, v.nombre || '').replace(/\{monto\}/g, '$ ' + Math.round(v.monto || 0).toLocaleString('es-AR'))
    .replace(/\{servicio\}/g, v.servicio || '').replace(/\{fecha\}/g, fecha).replace(/\{hora\}/g, v.hora || '')
    .replace(/\{datos\}/g, cfg.transferData || '').replace(/\{negocio\}/g, cfg.name || '');
}
