import { supabaseAdmin, json, rows, asList, getConfig } from '@/lib/supabase-server';
import { publicService, publicStaff, isPublicStaff, policy } from '@/lib/public';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sb = supabaseAdmin();
    const [cfg, s, st, cats] = await Promise.all([getConfig(sb), rows(sb, 'services'), rows(sb, 'staff'), rows(sb, 'categories')]);
    const services = asList(s).filter((x) => x.online !== false).map(publicService).sort((a, b) => a.order - b.order);
    const staff = asList(st).filter(isPublicStaff).map(publicStaff);
    const ids = new Set(services.map((x) => x.id));
    return json({
      business: { name: cfg.name || 'Mi negocio', slogan: cfg.slogan || '', address: cfg.address || '', phone: cfg.phone || '', logo: cfg.logo || '',
        online: cfg.online !== false, ...policy(cfg), deposits: !!cfg.depositsEnabled },
      services, staff,
      categories: asList(cats).map((c) => ({ id: c.id, name: c.name, services: (c.services || []).filter((x) => ids.has(x)) })).filter((c) => c.services.length),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo cargar la información' }, 500);
  }
}
