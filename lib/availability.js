// Lógica de disponibilidad compartida entre el panel (navegador) y la API pública (servidor).
// Todo trabaja en la hora local del negocio, no en la del servidor (Vercel corre en UTC).
//
// Modelo (todo en jsonb):
//  config.blocks        minutos de la hora que se ofrecen, ej. [0,30] (por defecto [0,15,30,45])
//  config.minAdvanceHours, maxDays
//  staff.hours[d]       { on, ranges:[{from,to}] }   d: 0=lunes … 6=domingo   (compatible con {on,from,to})
//  staff.hidden[d]      ['9:30', …]  horarios ocultos ese día de la semana
//  staff.svcCfg[svcId]  { days:[7 bool], price }  días y precio propio del profesional para un servicio
//  staff.storeId        sucursal principal · staff.active === false → no aparece online
//  service.type         'Regular' | 'De fecha variable' | 'Por cupos' | 'Recurrente'  (freq semanas, reps 0 = sin límite)
//  resources            { qty, storeId, hours?, services:{ svcId: minutosDeUso } }
//  novelties.kind:
//    'bloqueo'   staffId | scope:'store'+storeId; from,to,start,end  (multi-día) o freq/reps (recurrente)
//    'habilita'  staffId, storeId, date, start, end, services:[], sub:'fecha'|'cupos', capacity
//    'flexible'  staffId, from, to, hours (grilla semanal), services:[] (vacío = todos)
//    'rotacion'  staffId, storeId, exclusive, services:[], from(date), start, end, freq, reps

export const TZ = 'America/Argentina/Buenos_Aires';
export const ONLINE_PERM = 'Estar disponible para reserva online';
export const T_FECHA = 'De fecha variable', T_CUPOS = 'Por cupos', T_REC = 'Recurrente';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const pd = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
export const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffD = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
export const tm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export const ft = (m) => Math.floor(m / 60) + ':' + pad(m % 60);
export const up15 = (m) => Math.ceil((+m || 0) / 15) * 15;
/** 0 = lunes … 6 = domingo */
export const wd = (s) => (pd(s).getDay() + 6) % 7;
const vals = (o) => (Array.isArray(o) ? o : Object.values(o || {}));

/** Fecha (YYYY-MM-DD) y minutos del día en la zona horaria del negocio. */
export function localNow(tz = TZ, at = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at).map((x) => [x.type, x.value])
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: ((+p.hour) % 24) * 60 + (+p.minute) };
}

/** Rangos de un día de una grilla semanal, aceptando el formato viejo {from,to}. */
export function dayRanges(h) {
  if (!h || !h.on) return [];
  const r = h.ranges?.length ? h.ranges : [{ from: h.from, to: h.to }];
  return r.filter((x) => x.from && x.to && tm(x.to) > tm(x.from)).map((x) => ({ start: tm(x.from), end: tm(x.to) }));
}

/** ¿Ocurre una novedad recurrente en esta fecha? */
export function occursOn(first, freq, reps, date) {
  if (!first || date < first) return false;
  if (!+freq) return date === first;
  const d = diffD(first, date), step = 7 * (+freq);
  if (d % step) return false;
  return !+reps || d / step < +reps;
}

/** Fechas de una serie (turnos recurrentes / packs) desde `first` hasta `until` (inclusive). */
export function seriesDates(first, freq, reps, until, fromIndex = 0) {
  const out = [];
  for (let k = fromIndex; ; k++) {
    if (+reps && k >= +reps) break;
    const d = addD(first, k * 7 * (+freq || 1));
    if (until && d > until) break;
    out.push({ date: d, index: k });
    if (out.length > 400) break;
  }
  return out;
}

export const isActiveAppt = (a, now = Date.now()) =>
  a.status !== 'anulado' && !(a.status === 'pendiente_pago' && a.expiresAt && Date.parse(a.expiresAt) < now);

/** Intervalo [ini, fin) que un bloqueo ocupa en una fecha, o null. */
export function blockInterval(n, date) {
  if (n.allDay && !n.kind) return date >= n.from && date <= (n.to || n.from) ? [0, 1440] : null; // formato viejo
  if (+n.freq) return occursOn(n.from, n.freq, n.reps, date) ? [tm(n.start), tm(n.end) || 1440] : null;
  const to = n.to || n.from;
  if (date < n.from || date > to) return null;
  if (n.allDay) return [0, 1440];
  const s = date === n.from ? tm(n.start) : 0, e = date === to ? (tm(n.end) || 1440) : 1440;
  return e > s ? [s, e] : null;
}
const isBlock = (n) => !n.kind || n.kind === 'bloqueo';

/** Ventanas de atención de un profesional en una fecha. */
export function windows(ctx, date, staffId) {
  const st = ctx.staff[staffId];
  if (!st) return [];
  const w = wd(date), nov = vals(ctx.novelties).filter((n) => n.staffId === staffId);
  let out = [];
  const flex = nov.find((n) => n.kind === 'flexible' && date >= n.from && date <= (n.to || n.from));
  if (flex) dayRanges(flex.hours?.[w]).forEach((r) => out.push({ ...r, storeId: st.storeId || '', services: flex.services?.length ? flex.services : null, kind: 'flex' }));
  else dayRanges(st.hours?.[w]).forEach((r) => out.push({ ...r, storeId: st.storeId || '', services: null, kind: 'base' }));
  const rots = nov.filter((n) => n.kind === 'rotacion' && occursOn(n.from, n.freq, n.reps, date));
  if (rots.some((n) => n.exclusive)) out = [];
  rots.forEach((n) => out.push({ start: tm(n.start), end: tm(n.end), storeId: n.storeId || '', services: n.services?.length ? n.services : null, kind: 'rot' }));
  nov.filter((n) => n.kind === 'habilita' && n.date === date).forEach((n) => {
    const svc0 = ctx.services[n.services?.[0]];
    const end = n.sub === 'cupos' && svc0 ? tm(n.start) + (+svc0.dur || 0) : tm(n.end);
    out.push({ start: tm(n.start), end, storeId: n.storeId || st.storeId || '', services: n.services || [], kind: 'hab', sub: n.sub, capacity: +n.capacity || 1, novId: n.id });
  });
  return out;
}

/** Ventanas donde un servicio puede prestarse (ya descontadas las habilitaciones especiales). */
export function serviceWindows(ctx, date, svc, staffId) {
  const st = ctx.staff[staffId];
  if (!st || !svc) return [];
  const all = windows(ctx, date, staffId);
  if (svc.type === T_FECHA || svc.type === T_CUPOS) return all.filter((x) => x.kind === 'hab' && x.services.includes(svc.id));
  const cfg = st.svcCfg?.[svc.id];
  if (cfg?.days && cfg.days[wd(date)] === false) return [];
  const hab = all.filter((x) => x.kind === 'hab');
  let res = all.filter((x) => x.kind !== 'hab' && (!x.services || x.services.includes(svc.id)));
  for (const h of hab) { // la fecha variable / cupos bloquea a los regulares en su rango
    res = res.flatMap((x) => {
      if (h.end <= x.start || h.start >= x.end) return [x];
      const parts = [];
      if (h.start > x.start) parts.push({ ...x, end: h.start });
      if (h.end < x.end) parts.push({ ...x, start: h.end });
      return parts;
    });
  }
  return res;
}

export const staffFor = (ctx, svc, pub) => vals(ctx.staff).filter((s) =>
  (!svc || !svc.staff?.length || svc.staff.includes(s.id)) &&
  (!pub || ((s.perms || []).includes(ONLINE_PERM) && s.active !== false)));

export const priceFor = (ctx, svc, staffId) => {
  const p = ctx.staff?.[staffId]?.svcCfg?.[svc?.id]?.price;
  return p !== undefined && p !== '' && p !== null ? +p : +svc?.price || 0;
};

function resourcesFor(ctx, svc) {
  return vals(ctx.resources).filter((r) => (r.services && r.services[svc.id] !== undefined) || r.id === svc.resourceId)
    .map((r) => ({ r, min: +(r.services?.[svc.id]) || up15(svc.block || svc.dur) }));
}

/**
 * ¿Puede reservarse `svc` con `staffId` el `date` a los `start` minutos?
 * Devuelve la sucursal donde se prestaría, o null.
 */
export function freeAt(ctx, date, start, svc, staffId, ignoreId, opts = {}) {
  const st = ctx.staff[staffId];
  if (!st || !svc) return null;
  const dur = +svc.dur || 0, blk = up15(+svc.block || dur), now = opts.now || Date.now();
  const isCupos = svc.type === T_CUPOS;
  const win = serviceWindows(ctx, date, svc, staffId).find((x) =>
    (isCupos ? start === x.start : start >= x.start && start + dur <= x.end) && (!opts.storeId || x.storeId === opts.storeId));
  if (!win) return null;
  if (!isCupos && !opts.force) {
    const blocks = ctx.config?.blocks?.length ? ctx.config.blocks.map(Number) : [0, 15, 30, 45];
    if (!blocks.includes(start % 60)) return null;
    if ((st.hidden?.[wd(date)] || []).includes(ft(start))) return null;
  }
  // Bloqueos de agenda: siempre prevalecen
  for (const n of vals(ctx.novelties)) {
    if (!isBlock(n)) continue;
    const mine = n.staffId === staffId || n.staffId === 'all' || (n.scope === 'store' && n.storeId === win.storeId);
    if (!mine) continue;
    const iv = blockInterval(n, date);
    if (iv && start < iv[1] && iv[0] < start + blk) return null;
  }
  // Turnos del profesional
  let seats = 0;
  for (const a of vals(ctx.appts)) {
    if (a.id === ignoreId || a.date !== date || a.staffId !== staffId || !isActiveAppt(a, now)) continue;
    const s2 = tm(a.time), e2 = s2 + (+a.block || +a.dur);
    if (!(start < e2 && s2 < start + blk)) continue;
    if (isCupos && a.serviceId === svc.id && s2 === start) { seats++; continue; }
    return null;
  }
  if (isCupos && seats >= (win.capacity || 1)) return null;
  // Recursos compartidos (camillas, boxes…)
  for (const { r, min } of resourcesFor(ctx, svc)) {
    if (r.storeId && r.storeId !== win.storeId) continue;
    if (r.hours) { const rr = dayRanges(r.hours[wd(date)]); if (!rr.some((x) => start >= x.start && start + min <= x.end)) return null; }
    let used = 0;
    for (const a of vals(ctx.appts)) {
      if (a.id === ignoreId || a.date !== date || !isActiveAppt(a, now)) continue;
      const s = ctx.services[a.serviceId]; if (!s) continue;
      const m = +(r.services?.[s.id]) || (r.id === s.resourceId ? up15(s.block || s.dur) : 0);
      if (!m) continue;
      const s2 = tm(a.time);
      if (start < s2 + m && s2 < start + min) used++;
    }
    if (used >= (+r.qty || 1)) return null;
  }
  return win.storeId || '';
}

/** Horarios libres de un día. staffId puede ser 'any'. pub=true aplica las reglas de la reserva online. */
export function slotsFor(ctx, date, svc, staffId, ignoreId, pub, opts = {}) {
  const out = [], c = ctx.config || {};
  const now = localNow(c.timezone || TZ);
  const minAdv = c.minAdvanceHours !== undefined && c.minAdvanceHours !== '' ? (+c.minAdvanceHours) * 60 : (+c.minAdvance || 0);
  const ids = staffId === 'any' || !staffId ? staffFor(ctx, svc, pub).map((s) => s.id) : [staffId];
  const maxDate = addD(now.date, +c.maxDays || 60);
  if (date < now.date) return out;
  if (pub && date > maxDate) return out;
  const isRec = svc?.type === T_REC;
  const ignoreSet = new Set([].concat(ignoreId || []));
  for (let t = 0; t < 24 * 60; t += 15) {
    const nowMin = (date === now.date ? now.minutes : -1);
    if (date === now.date && t < nowMin + (pub ? minAdv : 0)) continue;
    for (const id of ids) {
      if (pub && (ctx.staff[id]?.active === false)) continue;
      const store = freeAtIgnoring(ctx, date, t, svc, id, ignoreSet, opts);
      if (store === null) continue;
      // Servicios recurrentes: la serie no puede chocar a futuro (dentro de la ventana de reserva)
      if (isRec && pub) {
        const next = seriesDates(date, svc.freq, svc.reps, addD(maxDate, 0), 1);
        if (next.some((x) => freeAtIgnoring(ctx, x.date, t, svc, id, ignoreSet, { ...opts, storeId: store }) === null)) continue;
      }
      out.push({ t, time: ft(t), who: id, storeId: store });
      break;
    }
  }
  return out;
}
function freeAtIgnoring(ctx, date, t, svc, id, ignoreSet, opts) {
  if (!ignoreSet || !ignoreSet.size) return freeAt(ctx, date, t, svc, id, null, opts);
  const c2 = { ...ctx, appts: vals(ctx.appts).filter((a) => !ignoreSet.has(a.id) && !(a.seriesId && ignoreSet.has('serie:' + a.seriesId))) };
  return freeAt(c2, date, t, svc, id, null, opts);
}

/** Estado de un día para pintar el calendario: 'ok' (verde), 'full' (rojo), 'off' (negro, no atiende). */
export function dayStatus(ctx, date, svc, staffId, pub, opts = {}) {
  const ids = staffId === 'any' || !staffId ? staffFor(ctx, svc, pub).map((s) => s.id) : [staffId];
  const works = ids.some((id) => serviceWindows(ctx, date, svc, id).some((x) => !opts.storeId || x.storeId === opts.storeId));
  if (!works) return { status: 'off', slots: [] };
  const slots = slotsFor(ctx, date, svc, staffId, opts.ignore, pub, opts);
  return { status: slots.length ? 'ok' : 'full', slots };
}

/** Sucursales donde se presta un servicio (según profesionales, rotaciones y habilitaciones). */
export function storesFor(ctx, svc, staffId, from, days = 30) {
  const ids = staffId && staffId !== 'any' ? [staffId] : staffFor(ctx, svc, true).map((s) => s.id);
  const set = new Set();
  for (let i = 0; i < days; i++) { const d = addD(from, i); ids.forEach((id) => serviceWindows(ctx, d, svc, id).forEach((x) => set.add(x.storeId || ''))); }
  return [...set];
}

/** Valida un cupón. Devuelve [cupon|null, mensaje]. */
export function checkCoupon(coupons, code, svcIds, today) {
  const c = vals(coupons).find((x) => x.code && x.code.toLowerCase() === String(code || '').trim().toLowerCase());
  if (!c) return [null, 'El código no existe'];
  if (c.active === false) return [null, 'El cupón está desactivado'];
  if (c.until && c.until < today) return [null, 'El cupón venció'];
  if (c.max && (+c.uses || 0) >= +c.max) return [null, 'El cupón alcanzó su límite de usos'];
  if (c.services?.length && !svcIds.some((id) => c.services.includes(id))) return [null, 'El cupón no aplica a estos servicios'];
  return [c, ''];
}

/** Reparte el descuento de un cupón entre los servicios. Devuelve un array de descuentos por ítem. */
export function splitDiscount(coupon, prices, svcIds) {
  if (!coupon) return prices.map(() => 0);
  let left = coupon.kind === 'pct' ? Infinity : +coupon.value;
  return prices.map((p, i) => {
    if (coupon.services?.length && !coupon.services.includes(svcIds[i])) return 0;
    if (coupon.kind === 'pct') return Math.round(p * (+coupon.value) / 100);
    const d = Math.min(left, p); left -= d; return d;
  });
}
