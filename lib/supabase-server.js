import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** Cliente con service role: solo se usa en rutas del servidor. Saltea RLS. */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

const asMap = (rows) => Object.fromEntries((rows || []).map((r) => [r.id, { ...r.data, id: r.id }]));
const asList = (rows) => (rows || []).map((r) => ({ ...r.data, id: r.id }));

async function all(sb, table) {
  const { data, error } = await sb.from(table).select('id,data');
  if (error) throw error;
  return data;
}

/** Carga lo necesario para calcular disponibilidad entre dos fechas (inclusive). */
export async function loadCtx(sb, from, to) {
  const [config, staff, services, novelties, resources, appts] = await Promise.all([
    all(sb, 'config'), all(sb, 'staff'), all(sb, 'services'), all(sb, 'novelties'), all(sb, 'resources'),
    sb.from('appts').select('id,data').gte('data->>date', from).lte('data->>date', to).then((r) => { if (r.error) throw r.error; return r.data; }),
  ]);
  return {
    config: asMap(config).main || {},
    staff: asMap(staff), services: asMap(services), novelties: asList(novelties),
    resources: asMap(resources), appts: asList(appts),
  };
}

export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
