import { supabaseAdmin, loadCtx, json, rows, asList, save, saveMany } from '@/lib/supabase-server';
import { slotsFor, checkCoupon, splitDiscount, localNow, TZ, T_REC, seriesDates, addD, priceFor } from '@/lib/availability';
import { cleanText, isDate, isTime, normTime, isPublicStaff, newToken, newId, stamp, policy, fillDeposit } from '@/lib/public';
import { sendEmail, apptsHtml } from '@/lib/email';

// POST { items:[{serviceId, staffId, date, time}], client:{first,last,phone,email}, address, notes, coupon, acceptTerms }
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Datos inválidos' }, 400); }
  const items = Array.isArray(body.items) ? body.items.slice(0, 5) : [];
  if (!items.length) return json({ error: 'Elegí al menos un servicio' }, 400);
  if (items.some((i) => !isDate(i.date) || !isTime(i.time))) return json({ error: 'Fecha u hora inválida' }, 400);

  try {
    const sb = supabaseAdmin();
    const dates = items.map((i) => i.date).sort();
    const ctx = await loadCtx(sb, dates[0], addD(dates[dates.length - 1], 400));
    const cfg = ctx.config, pol = policy(cfg), tz = cfg.timezone || TZ, today = localNow(tz).date;
    if (cfg.online === false) return json({ error: 'La reserva online está pausada' }, 403);
    if (pol.terms.length && !body.acceptTerms) return json({ error: 'Tenés que aceptar los términos y condiciones' }, 400);

    // Cliente: nombre, apellido y WhatsApp (sin cuenta ni contraseña)
    const cl = body.client || {};
    const first = cleanText(cl.first, 60), last = cleanText(cl.last, 60), phone = cleanText(cl.phone, 30), email = cleanText(cl.email, 120).toLowerCase();
    if (!first || !last) return json({ error: 'Ingresá tu nombre y apellido' }, 400);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 6) return json({ error: 'Ingresá tu WhatsApp' }, 400);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'El email no es válido' }, 400);
    const clients = asList(await rows(sb, 'clients'));
    const found = clients.find((c) => String(c.phone || '').replace(/\D/g, '').slice(-8) === digits.slice(-8));
    if (found?.blocked) return json({ error: 'No es posible reservar online. Comunicate con la peluquería.' }, 403);
    const clientId = found?.id || newId();
    const client = { ...(found || { created: today }), id: clientId, first, last, phone, email: email || found?.email || '' };

    const booked = [], series = [];
    const horizon = addD(today, pol.maxDays);
    const group = newId(), token = newToken(), created = stamp(tz), notes = cleanText(body.notes, 500);
    for (const it of items) {
      const svc = ctx.services[it.serviceId];
      if (!svc || svc.online === false) return json({ error: 'Uno de los servicios ya no está disponible' }, 409);
      const staffId = it.staffId && it.staffId !== 'any' ? it.staffId : null;
      if (staffId && !(ctx.staff[staffId] && isPublicStaff(ctx.staff[staffId]))) return json({ error: 'Profesional no disponible' }, 409);
      const slot = slotsFor(ctx, it.date, svc, staffId || 'any', null, true).find((s) => s.time === normTime(it.time));
      if (!slot) return json({ error: `El horario ${it.time} de ${svc.name} ya no está disponible. Elegí otro.` }, 409);
      if (svc.mode === 'A domicilio' && !cleanText(body.address, 200)) return json({ error: 'Indicá el domicilio donde se hará el servicio' }, 400);
      const base = { serviceId: svc.id, serviceName: svc.name, staffId: slot.who, time: slot.time, dur: +svc.dur,
        block: Math.ceil((+svc.block || +svc.dur) / 15) * 15, price: svc.priceTBD ? 0 : priceFor(ctx, svc, slot.who), priceTBD: !!svc.priceTBD,
        mode: svc.mode || 'Presencial', address: svc.mode === 'A domicilio' ? cleanText(body.address, 200) : '', status: 'confirmado',
        clientId, notes, payments: [], comments: [], history: [], attachments: [], source: 'online', created, token, group, reschedules: 0 };
      if (svc.type === T_REC) {
        const sid = newId(), list = seriesDates(it.date, svc.freq, svc.reps, +svc.reps ? null : horizon);
        series.push({ id: sid, serviceId: svc.id, staffId: slot.who, clientId, time: slot.time, first: it.date, freq: +svc.freq || 1, reps: +svc.reps || 0, lastDate: list[list.length - 1].date, created });
        list.forEach((x) => { const a = { ...base, id: newId(), date: x.date, seriesId: sid, seriesIndex: x.index, seriesTotal: +svc.reps || 0 }; ctx.appts.push(a); booked.push(a); });
      } else {
        const a = { ...base, id: newId(), date: it.date }; ctx.appts.push(a); booked.push(a);
      }
    }

    let coupon = null;
    if (body.coupon) {
      const [c, msg] = checkCoupon(asList(await rows(sb, 'coupons')), cleanText(body.coupon, 40), booked.map((b) => b.serviceId), today);
      if (!c) return json({ error: msg }, 400);
      coupon = c;
    }
    const firsts = booked.filter((b) => !b.seriesIndex);
    const disc = splitDiscount(coupon, firsts.map((b) => b.price), firsts.map((b) => b.serviceId));
    firsts.forEach((b, i) => { b.discount = disc[i]; b.coupon = disc[i] ? coupon.code : ''; });

    // Seña por transferencia: se calcula y se le muestra el mensaje configurado
    let deposit = 0;
    if (cfg.depositsEnabled && client.deposit !== 'no') {
      for (const b of firsts) {
        const pct = client.deposit === 'si' ? (+ctx.services[b.serviceId].deposit || +cfg.defaultDeposit || 50) : +ctx.services[b.serviceId].deposit || 0;
        const amt = Math.round(((b.price - (b.discount || 0)) * pct) / 100);
        if (amt > 0) { b.depositDue = amt; deposit += amt; }
      }
    }

    await save(sb, 'clients', client);
    await saveMany(sb, 'series', series);
    await saveMany(sb, 'appts', booked);
    if (coupon) await save(sb, 'coupons', { ...coupon, uses: (+coupon.uses || 0) + 1 });

    const depositMsg = deposit > 0 ? fillDeposit(cfg, { nombre: first, monto: deposit, servicio: firsts.map((b) => b.serviceName).join(' + '), fecha: firsts[0].date, hora: firsts[0].time }) : '';
    if (client.email) await sendEmail(client.email, `Turno reservado · ${cfg.name || ''}`, apptsHtml(cfg, firsts, ctx.services, '¡Tu turno quedó reservado!', `${depositMsg ? `<p style="white-space:pre-line">${depositMsg.replace(/</g, '&lt;')}</p>` : ''}<p>Código para gestionar tu turno: <b>${token}</b></p>`));
    if (cfg.notifyEmail) await sendEmail(cfg.notifyEmail, `Nueva reserva online: ${first} ${last}`, apptsHtml(cfg, firsts, ctx.services, 'Nueva reserva online'));
    return json({ token, deposit, depositMsg, businessPhone: cfg.phone || '',
      appts: firsts.map((b) => ({ service: b.serviceName, date: b.date, time: b.time, staffId: b.staffId, price: b.price - (b.discount || 0), series: b.seriesId ? booked.filter((x) => x.seriesId === b.seriesId).length : 0 })) });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo guardar la reserva. Probá de nuevo.' }, 500);
  }
}
