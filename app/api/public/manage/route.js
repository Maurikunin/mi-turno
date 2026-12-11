import { supabaseAdmin, loadCtx, json, rows, asList, getConfig, save } from '@/lib/supabase-server';
import { slotsFor, localNow, tm, pd, TZ, addD, T_CUPOS, isActiveAppt } from '@/lib/availability';
import { cleanText, isDate, isTime, normTime, stamp, policy } from '@/lib/public';

// POST { code?, action: 'list' | 'cancel' | 'reschedule', id?, date?, time? }
// Se identifica con el código de la reserva.
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Datos inválidos' }, 400); }
  try {
    const sb = supabaseAdmin();
    const code = cleanText(body.code, 12).toUpperCase();
    if (code.length < 6) return json({ error: 'Ingresá el código de tu reserva' }, 400);
    const cfg = await getConfig(sb), pol = policy(cfg), tz = cfg.timezone || TZ, now = localNow(tz);
    const mine = asList(await rows(sb, 'appts', (q) => q.eq('data->>token', code)));
    const list = mine.filter((a) => isActiveAppt(a) && a.date >= now.date).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const hoursLeft = (a) => (pd(a.date) - pd(now.date)) / 36e5 + (tm(a.time) - now.minutes) / 60;
    const canCancel = (a) => hoursLeft(a) >= pol.cancelHours;
    const services = Object.fromEntries((await rows(sb, 'services')).map((r) => [r.id, r.data]));
    const canResched = (a) => services[a.serviceId]?.type !== T_CUPOS && hoursLeft(a) >= pol.rescheduleHours && (+a.reschedules || 0) < pol.maxReschedules;
    const view = (a) => ({ id: a.id, service: a.serviceName, serviceId: a.serviceId, staffId: a.staffId, storeId: a.storeId || '', date: a.date, time: a.time,
      status: a.status, canCancel: canCancel(a), canReschedule: canResched(a), series: a.seriesId ? `${(a.seriesIndex || 0) + 1}${a.seriesTotal ? ' de ' + a.seriesTotal : ''}` : '' });

    if (!body.action || body.action === 'list') {
      if (!list.length) return json({ error: 'No encontramos turnos activos con ese código' }, 404);
      return json({ appts: list.map(view), policy: { cancelHours: pol.cancelHours, rescheduleHours: pol.rescheduleHours, maxReschedules: pol.maxReschedules } });
    }
    const a = list.find((x) => x.id === body.id);
    if (!a) return json({ error: 'Turno no encontrado' }, 404);
    const history = [...(a.history || [])];

    if (body.action === 'cancel') {
      if (!canCancel(a)) return json({ error: `Faltan menos de ${pol.cancelHours} horas: comunicate con el negocio.` }, 409);
      history.push({ t: stamp(tz), text: 'Cancelado por el cliente desde la página de reservas' });
      await save(sb, 'appts', { ...a, status: 'anulado', history });
      return json({ ok: true });
    }
    if (body.action === 'reschedule') {
      if (!canResched(a)) return json({ error: (+a.reschedules || 0) >= pol.maxReschedules ? 'Ya no podés reprogramar este turno: comunicate con el negocio.' : `Solo podés reprogramar hasta ${pol.rescheduleHours} horas antes. Podés anularlo.` }, 409);
      if (!isDate(body.date) || !isTime(body.time)) return json({ error: 'Fecha u hora inválida' }, 400);
      const ctx = await loadCtx(sb, body.date, addD(body.date, 1));
      const svc = ctx.services[a.serviceId];
      const ok = svc && slotsFor(ctx, body.date, { ...svc, type: 'Regular' }, a.staffId, a.id, true).some((s) => s.time === normTime(body.time));
      if (!ok) return json({ error: 'Ese horario ya no está disponible' }, 409);
      history.push({ t: stamp(tz), text: `Reprogramado por el cliente: ${a.date} ${a.time} → ${body.date} ${normTime(body.time)}` });
      await save(sb, 'appts', { ...a, date: body.date, time: normTime(body.time), history, reschedules: (+a.reschedules || 0) + 1 });
      return json({ ok: true });
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo procesar el pedido' }, 500);
  }
}
