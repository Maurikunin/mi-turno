import { supabaseAdmin, loadCtx, json } from '@/lib/supabase-server';
import { slotsFor, checkCoupon, splitDiscount, localNow, TZ } from '@/lib/availability';
import { cleanText, isDate, isTime, isPublicStaff, newToken, newId, stamp } from '@/lib/public';

// POST { items:[{serviceId, staffId, date, time}], client:{first,last,email,phone}, notes, coupon }
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Datos inválidos' }, 400); }
  const items = Array.isArray(body.items) ? body.items.slice(0, 5) : [];
  const cl = body.client || {};
  const first = cleanText(cl.first, 60), last = cleanText(cl.last, 60), email = cleanText(cl.email, 120).toLowerCase(), phone = cleanText(cl.phone, 30);
  if (!items.length) return json({ error: 'Elegí al menos un servicio' }, 400);
  if (!first) return json({ error: 'Ingresá tu nombre' }, 400);
  if (!phone.replace(/\D/g, '') && !email) return json({ error: 'Ingresá un teléfono o un email' }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'El email no es válido' }, 400);
  if (items.some((i) => !isDate(i.date) || !isTime(i.time))) return json({ error: 'Fecha u hora inválida' }, 400);

  try {
    const sb = supabaseAdmin();
    const dates = items.map((i) => i.date).sort();
    const ctx = await loadCtx(sb, dates[0], dates[dates.length - 1]);
    const tz = ctx.config.timezone || TZ;
    if (ctx.config.online === false) return json({ error: 'La reserva online está pausada' }, 403);

    // Validar cada horario contra la agenda real (y contra los otros ítems de la misma reserva)
    const booked = [];
    for (const it of items) {
      const svc = ctx.services[it.serviceId];
      if (!svc || svc.online === false) return json({ error: 'Uno de los servicios ya no está disponible' }, 409);
      const staffId = it.staffId === 'any' ? null : it.staffId;
      if (staffId && !(ctx.staff[staffId] && isPublicStaff(ctx.staff[staffId]))) return json({ error: 'Profesional no disponible' }, 409);
      const slot = slotsFor(ctx, it.date, svc, staffId || 'any', null, true).find((s) => s.time === it.time.replace(/^0/, ''));
      if (!slot) return json({ error: `El horario ${it.time} de ${svc.name} ya no está disponible. Elegí otro.` }, 409);
      const a = { id: newId(), serviceId: svc.id, serviceName: svc.name, staffId: staffId || slot.who, date: it.date, time: slot.time,
        dur: +svc.dur, block: +svc.block || +svc.dur, price: +svc.price || 0, status: 'confirmado' };
      ctx.appts.push(a); booked.push(a);
    }

    // Cupón
    let coupon = null;
    if (body.coupon) {
      const { data } = await sb.from('coupons').select('id,data');
      const [c, msg] = checkCoupon((data || []).map((r) => ({ ...r.data, id: r.id })), cleanText(body.coupon, 40), booked.map((b) => b.serviceId), localNow(tz).date);
      if (!c) return json({ error: msg }, 400);
      coupon = c;
    }
    const disc = splitDiscount(coupon, booked.map((b) => b.price), booked.map((b) => b.serviceId));

    // Cliente: reutiliza si coincide teléfono o email
    const { data: crow } = await sb.from('clients').select('id,data');
    const digits = phone.replace(/\D/g, '');
    const found = (crow || []).find((r) => (digits && String(r.data.phone || '').replace(/\D/g, '') === digits) || (email && String(r.data.email || '').toLowerCase() === email));
    const clientId = found?.id || newId();
    const cdata = found ? { ...found.data, first: first || found.data.first, last: last || found.data.last, email: email || found.data.email, phone: phone || found.data.phone }
                        : { first, last, email, phone, created: localNow(tz).date };
    const up = await sb.from('clients').upsert({ id: clientId, data: { ...cdata, id: clientId }, updated_at: new Date().toISOString() });
    if (up.error) throw up.error;

    const token = newToken(), group = newId(), created = stamp(tz), notes = cleanText(body.notes, 500);
    const rows = booked.map((b, i) => ({ id: b.id, data: { ...b, clientId, discount: disc[i], coupon: disc[i] ? coupon.code : '', notes,
      payments: [], comments: [], history: [], attachments: [], source: 'online', created, token, group } }));
    const ins = await sb.from('appts').insert(rows);
    if (ins.error) throw ins.error;
    if (coupon) await sb.from('coupons').update({ data: { ...coupon, uses: (+coupon.uses || 0) + 1 } }).eq('id', coupon.id);

    return json({ token, appts: booked.map((b, i) => ({ service: b.serviceName, date: b.date, time: b.time, staffId: b.staffId, price: b.price - disc[i] })) });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo guardar la reserva. Probá de nuevo.' }, 500);
  }
}
