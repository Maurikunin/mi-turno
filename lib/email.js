import 'server-only';
// Emails con Resend (https://resend.com). Si no hay RESEND_API_KEY, no se envía nada.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const emailEnabled = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export async function sendEmail(to, subject, html) {
  if (!emailEnabled() || !to) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html }),
    });
  } catch (e) { console.error('email', e); }
}
const DN = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const fdate = (s) => { const [y, m, d] = s.split('-').map(Number); const w = (new Date(y, m - 1, d).getDay() + 6) % 7; return `${DN[w]} ${d}/${m}`; };
/** Cuerpo de mail con el detalle de los turnos y las aclaraciones de cada servicio. */
export function apptsHtml(cfg, appts, services, title, extra = '') {
  return `<div style="font-family:Arial,sans-serif;max-width:520px">
  <h2 style="margin:0 0 8px">${esc(title)}</h2>
  ${appts.map((a) => `<p style="border:1px solid #ddd;border-radius:10px;padding:10px"><b>${esc(a.serviceName)}</b><br>${fdate(a.date)} a las ${esc(a.time)} hs${a.address ? '<br>Domicilio: ' + esc(a.address) : ''}
  ${(services[a.serviceId]?.notes || '').split('\n').filter(Boolean).map((n, i) => `<br>${i + 1}. ${esc(n)}`).join('')}</p>`).join('')}
  <p>${esc(cfg.name || '')} · ${esc(cfg.address || '')}</p>${extra}</div>`;
}
