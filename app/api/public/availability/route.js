import { supabaseAdmin, loadCtx, json } from '@/lib/supabase-server';
import { slotsFor, addD, localNow, TZ } from '@/lib/availability';
import { isDate, isPublicStaff } from '@/lib/public';

export const dynamic = 'force-dynamic';

// GET /api/public/availability?service=ID&staff=ID|any&from=YYYY-MM-DD&days=7[&ignore=APPT_ID&code=TOKEN]
export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const service = q.get('service'), staff = q.get('staff') || 'any';
  const days = Math.min(42, Math.max(1, +q.get('days') || 7));
  let from = q.get('from');
  try {
    const sb = supabaseAdmin();
    const today = localNow(TZ).date;
    if (!isDate(from) || from < today) from = today;
    const to = addD(from, days - 1);
    const ctx = await loadCtx(sb, from, to);
    if (ctx.config.online === false) return json({ error: 'La reserva online está pausada' }, 403);
    const svc = ctx.services[service];
    if (!svc || svc.online === false) return json({ error: 'Servicio no disponible' }, 404);
    if (staff !== 'any' && !(ctx.staff[staff] && isPublicStaff(ctx.staff[staff]))) return json({ error: 'Profesional no disponible' }, 404);
    // Reprogramación: solo se ignora el turno si el código coincide
    let ignore = null;
    const ig = q.get('ignore'), code = q.get('code');
    if (ig && code) { const a = ctx.appts.find((x) => x.id === ig); if (a && a.token === code) ignore = ig; }
    const out = {};
    for (let i = 0; i < days; i++) {
      const d = addD(from, i);
      out[d] = slotsFor(ctx, d, svc, staff, ignore, true).map((s) => ({ time: s.time, who: s.who }));
    }
    return json({ from, days: out });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo calcular la disponibilidad' }, 500);
  }
}
