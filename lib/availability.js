// Lógica de disponibilidad compartida entre el panel (navegador) y la API pública (servidor).
// Todo trabaja en la hora local del negocio, no en la del servidor (Vercel corre en UTC).

export const TZ = 'America/Argentina/Buenos_Aires';
export const ONLINE_PERM = 'Estar disponible para reserva online';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const pd = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
export const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const tm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export const ft = (m) => Math.floor(m / 60) + ':' + pad(m % 60);
/** 0 = lunes … 6 = domingo */
export const wd = (s) => (pd(s).getDay() + 6) % 7;

/** Fecha (YYYY-MM-DD) y minutos del día en la zona horaria del negocio. */
export function localNow(tz = TZ, at = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at).map((x) => [x.type, x.value])
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: (+p.hour) * 60 + (+p.minute) };
}

const active = (a) => a.status !== 'anulado';
const vals = (o) => (Array.isArray(o) ? o : Object.values(o || {}));

/**
 * ctx = { staff:{id:obj}, services:{id:obj}, appts:[...], novelties:[...], resources:{id:obj}, config:{} }
 */
export function staffFor(ctx, svc, pub) {
  return vals(ctx.staff).filter((s) =>
    (!svc || !svc.staff?.length || svc.staff.includes(s.id)) &&
    (!pub || (s.perms || []).includes(ONLINE_PERM)));
}

export function freeAt(ctx, date, start, svc, staffId, ignoreId) {
  const st = ctx.staff[staffId];
  if (!st || !svc) return false;
  const h = st.hours?.[wd(date)];
  if (!h || !h.on) return false;
  const blk = +svc.block || +svc.dur, end = start + (+svc.dur);
  if (start < tm(h.from) || end > tm(h.to)) return false;
  const appts = vals(ctx.appts);
  for (const a of appts) {
    if (a.id === ignoreId || a.date !== date || a.staffId !== staffId || !active(a)) continue;
    const s2 = tm(a.time), e2 = s2 + (+a.block || +a.dur);
    if (start < e2 && s2 < start + blk) return false;
  }
  for (const n of vals(ctx.novelties)) {
    if (n.staffId !== staffId && n.staffId !== 'all') continue;
    if (date < n.from || date > (n.to || n.from)) continue;
    if (n.allDay) return false;
    if (start < tm(n.end) && tm(n.start) < start + blk) return false;
  }
  const r = svc.resourceId && ctx.resources?.[svc.resourceId];
  if (r) {
    let used = 0;
    for (const a of appts) {
      if (a.id === ignoreId || a.date !== date || !active(a)) continue;
      const s = ctx.services[a.serviceId];
      if (!s || s.resourceId !== r.id) continue;
      const s2 = tm(a.time), e2 = s2 + (+a.block || +a.dur);
      if (start < e2 && s2 < start + blk) used++;
    }
    if (used >= (+r.qty || 1)) return false;
  }
  return true;
}

/** Horarios libres de un día. staffId puede ser 'any'. pub=true aplica las reglas de la reserva online. */
export function slotsFor(ctx, date, svc, staffId, ignoreId, pub) {
  const out = [], c = ctx.config || {}, step = +c.interval || 15;
  const now = localNow(c.timezone || TZ);
  const ids = staffId === 'any' ? staffFor(ctx, svc, pub).map((s) => s.id) : [staffId];
  if (date < now.date) return out;
  if (pub && date > addD(now.date, +c.maxDays || 60)) return out;
  for (let t = 0; t < 24 * 60; t += step) {
    if (date === now.date && t < now.minutes + (pub ? (+c.minAdvance || 0) : 0)) continue;
    const who = ids.find((id) => freeAt(ctx, date, t, svc, id, ignoreId));
    if (who) out.push({ t, time: ft(t), who });
  }
  return out;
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
