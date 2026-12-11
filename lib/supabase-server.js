import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** Cliente con service role: solo se usa en rutas del servidor. Saltea RLS. */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

export const asMap = (rows) => Object.fromEntries((rows || []).map((r) => [r.id, { ...r.data, id: r.id }]));
export const asList = (rows) => (rows || []).map((r) => ({ ...r.data, id: r.id }));

export async function rows(sb, table, build) {
  let q = sb.from(table).select('id,data');
  if (build) q = build(q);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}
export async function getConfig(sb) {
  const { data } = await sb.from('config').select('data').eq('id', 'main').maybeSingle();
  return data?.data || {};
}
export async function save(sb, table, obj) {
  const { error } = await sb.from(table).upsert({ id: obj.id, data: obj, updated_at: new Date().toISOString() });
  if (error) throw error;
  return obj;
}
export async function saveMany(sb, table, list) {
  if (!list.length) return;
  const { error } = await sb.from(table).upsert(list.map((o) => ({ id: o.id, data: o, updated_at: new Date().toISOString() })));
  if (error) throw error;
}

/** Carga lo necesario para calcular disponibilidad entre dos fechas (inclusive). */
export async function loadCtx(sb, from, to) {
  const [config, staff, services, novelties, resources, appts] = await Promise.all([
    getConfig(sb), rows(sb, 'staff'), rows(sb, 'services'), rows(sb, 'novelties'), rows(sb, 'resources'),
    rows(sb, 'appts', (q) => q.gte('data->>date', from).lte('data->>date', to)),
  ]);
  return { config, staff: asMap(staff), services: asMap(services), novelties: asList(novelties), resources: asMap(resources), appts: asList(appts) };
}

export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export const baseUrl = (req) => process.env.PUBLIC_URL || new URL(req.url).origin;
