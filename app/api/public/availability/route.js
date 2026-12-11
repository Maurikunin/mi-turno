import { supabaseAdmin, loadCtx, json } from '@/lib/supabase-server';
import { dayStatus, addD, localNow, TZ } from '@/lib/availability';
import { isDate, isPublicStaff } from '@/lib/public';

export const dynamic = 'force-dynamic';

// GET /api/public/availability?service=ID&staff=ID|any&store=ID&from=YYYY-MM-DD&days=7[&ignore=APPT_ID&code=TOKEN]
export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const service = q.get('service'), staff = q.get('staff') || 'any';
  const days = Math.min(42, Math.max(1, +q.get('days') || 7));
  let from = q.get('from');
  try {
    const sb = supabaseAdmin();
    const today = localNow(TZ).date;
    if (!isDate(from) || from < today) from = today;
    const ctx = await loadCtx(sb, from, addD(from, days - 1 + 400)); // +400: choques a futuro de servicios recurrentes
    if (ctx.config.online === false) return json({ error: 'La reserva online está pausada' }, 403);
    const svc = ctx.services[service];
    if (!svc || svc.online === false) return json({ error: 'Servicio no disponible' }, 404);
    if (staff !== 'any' && !(ctx.staff[staff] && isPublicStaff(ctx.staff[staff]))) return json({ error: 'Profesional no disponible' }, 404);
    let ignore = null;
    const ig = q.get('ignore'), code = q.get('code');
    if (ig && code) { const a = ctx.appts.find((x) => x.id === ig); if (a && a.token === code) ignore = ig; }
    const out = {};
    for (let i = 0; i < days; i++) {
      const d = addD(from, i);
      const r = dayStatus(ctx, d, svc, staff, true, { ignore });
      out[d] = { status: r.status, slots: r.slots.map((s) => ({ time: s.time, who: s.who })) };
    }
    return json({ from, days: out });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo calcular la disponibilidad' }, 500);
  }
}
