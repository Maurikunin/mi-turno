import { supabaseAdmin, loadCtx, json } from '@/lib/supabase-server';
import { slotsFor, localNow, tm, pd, TZ, addD } from '@/lib/availability';
import { cleanText, isDate, isTime, stamp } from '@/lib/public';

// POST { code, action: 'list' | 'cancel' | 'reschedule', id?, date?, time? }
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Datos inválidos' }, 400); }
  const code = cleanText(body.code, 12).toUpperCase();
  if (code.length < 6) return json({ error: 'Ingresá el código de tu reserva' }, 400);
  try {
    const sb = supabaseAdmin();
    const { data: cfgRow } = await sb.from('config').select('data').eq('id', 'main').maybeSingle();
    const cfg = cfgRow?.data || {}, tz = cfg.timezone || TZ, now = localNow(tz);
    const { data, error } = await sb.from('appts').select('id,data').eq('data->>token', code);
    if (error) throw error;
    const list = (data || []).map((r) => ({ ...r.data, id: r.id })).filter((a) => a.status !== 'anulado' && a.date >= now.date);
    // Horas que faltan para el turno, en hora local del negocio
    const hoursLeft = (a) => ((pd(a.date) - pd(now.date)) / 36e5) + (tm(a.time) - now.minutes) / 60;
    const canChange = (a) => hoursLeft(a) >= (+cfg.cancelHours || 0);
    const view = (a) => ({ id: a.id, service: a.serviceName, serviceId: a.serviceId, staffId: a.staffId, date: a.date, time: a.time, canChange: canChange(a) });

    if (!body.action || body.action === 'list') {
      if (!list.length) return json({ error: 'No encontramos turnos activos con ese código' }, 404);
      return json({ appts: list.map(view), cancelHours: +cfg.cancelHours || 0 });
    }
    const a = list.find((x) => x.id === body.id);
    if (!a) return json({ error: 'Turno no encontrado' }, 404);
    if (!canChange(a)) return json({ error: `Faltan menos de ${cfg.cancelHours} horas: comunicate con el negocio.` }, 409);
    const history = [...(a.history || [])];

    if (body.action === 'cancel') {
      history.push({ t: stamp(tz), text: 'Cancelado por el cliente desde la página de reservas' });
      const up = await sb.from('appts').update({ data: { ...a, status: 'anulado', history }, updated_at: new Date().toISOString() }).eq('id', a.id);
      if (up.error) throw up.error;
      return json({ ok: true });
    }
    if (body.action === 'reschedule') {
      if (!isDate(body.date) || !isTime(body.time)) return json({ error: 'Fecha u hora inválida' }, 400);
      const ctx = await loadCtx(sb, body.date, body.date);
      const svc = ctx.services[a.serviceId];
      const ok = svc && slotsFor(ctx, body.date, svc, a.staffId, a.id, true).some((s) => s.time === body.time.replace(/^0/, ''));
      if (!ok) return json({ error: 'Ese horario ya no está disponible' }, 409);
      history.push({ t: stamp(tz), text: `Reprogramado por el cliente: ${a.date} ${a.time} → ${body.date} ${body.time}` });
      const up = await sb.from('appts').update({ data: { ...a, date: body.date, time: body.time.replace(/^0/, ''), history }, updated_at: new Date().toISOString() }).eq('id', a.id);
      if (up.error) throw up.error;
      return json({ ok: true });
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo procesar el pedido' }, 500);
  }
}
