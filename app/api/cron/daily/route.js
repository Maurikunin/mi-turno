import { supabaseAdmin, json, rows, asList, saveMany, getConfig } from '@/lib/supabase-server';
import { localNow, addD, seriesDates, TZ } from '@/lib/availability';
import { newId, stamp, policy } from '@/lib/public';
import { sendEmail, apptsHtml } from '@/lib/email';

// Tarea diaria (vercel.json → crons): extiende las series recurrentes
// y envía los dos recordatorios por email (el día anterior y el mismo día).
export async function GET(req) {
  if (process.env.CRON_SECRET && req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return json({ error: 'No autorizado' }, 401);
  const sb = supabaseAdmin();
  const cfg = await getConfig(sb), tz = cfg.timezone || TZ, today = localNow(tz).date, horizon = addD(today, policy(cfg).maxDays);
  const services = Object.fromEntries((await rows(sb, 'services')).map((r) => [r.id, r.data]));
  // 1) Series sin límite: generar turnos hasta el horizonte de la agenda
  const series = asList(await rows(sb, 'series')).filter((s) => !s.ended && !+s.reps && s.lastDate < horizon);
  const newAppts = [], touched = [];
  for (const s of series) {
    const prev = asList(await rows(sb, 'appts', (q) => q.eq('data->>seriesId', s.id))).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!prev) continue;
    const next = seriesDates(s.first, s.freq, 0, horizon).filter((x) => x.date > s.lastDate);
    next.forEach((x) => newAppts.push({ ...prev, id: newId(), date: x.date, time: s.time, seriesIndex: x.index, status: 'confirmado', payments: [], comments: [], history: [], attachments: [], expiresAt: '', created: stamp(tz) }));
    if (next.length) touched.push({ ...s, lastDate: next[next.length - 1].date });
  }
  await saveMany(sb, 'appts', newAppts); await saveMany(sb, 'series', touched);
  // 3) Recordatorios por email
  let sent = 0;
  for (const [day, title] of [[addD(today, 1), 'Te recordamos tu turno de mañana'], [today, 'Hoy tenés turno']]) {
    const list = asList(await rows(sb, 'appts', (q) => q.eq('data->>date', day))).filter((a) => a.status === 'confirmado' || a.status === 'completado');
    const byClient = {};
    list.forEach((a) => (byClient[a.clientId] = byClient[a.clientId] || []).push(a));
    for (const [cid, l] of Object.entries(byClient)) {
      const c = asList(await rows(sb, 'clients', (q) => q.eq('id', cid)))[0];
      if (c?.email && !/@sin-email\./.test(c.email)) { await sendEmail(c.email, `${title} · ${cfg.name || ''}`, apptsHtml(cfg, l, services, title)); sent++; }
    }
  }
  return json({ ok: true, seriesExtended: touched.length, created: newAppts.length, reminders: sent });
}
