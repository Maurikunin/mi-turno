import { supabaseAdmin, json } from '@/lib/supabase-server';
import { publicService, publicStaff, isPublicStaff } from '@/lib/public';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sb = supabaseAdmin();
    const [c, s, st] = await Promise.all([
      sb.from('config').select('data').eq('id', 'main').maybeSingle(),
      sb.from('services').select('id,data'),
      sb.from('staff').select('id,data'),
    ]);
    const cfg = c.data?.data || {};
    const services = (s.data || []).map((r) => ({ ...r.data, id: r.id })).filter((x) => x.online !== false)
      .map(publicService).sort((a, b) => a.order - b.order);
    const staff = (st.data || []).map((r) => ({ ...r.data, id: r.id })).filter(isPublicStaff).map(publicStaff);
    return json({
      business: { name: cfg.name || 'Mi negocio', slogan: cfg.slogan || '', address: cfg.address || '', phone: cfg.phone || '',
        online: cfg.online !== false, maxDays: +cfg.maxDays || 60, policy: cfg.policy || '', cancelHours: +cfg.cancelHours || 0 },
      services, staff,
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo cargar la información' }, 500);
  }
}
