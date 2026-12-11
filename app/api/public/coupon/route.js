import { supabaseAdmin, json, rows, asList } from '@/lib/supabase-server';
import { checkCoupon, localNow, TZ } from '@/lib/availability';
import { cleanText } from '@/lib/public';

export async function POST(req) {
  try {
    const body = await req.json();
    const code = cleanText(body.code, 40), ids = Array.isArray(body.services) ? body.services.map(String) : [];
    const [c, msg] = checkCoupon(asList(await rows(supabaseAdmin(), 'coupons')), code, ids, localNow(TZ).date);
    if (!c) return json({ error: msg }, 400);
    return json({ code: c.code, kind: c.kind, value: +c.value, services: c.services || [] });
  } catch (e) {
    return json({ error: 'No se pudo validar el cupón' }, 500);
  }
}
