// Panel de administración. Es una app sin framework (plantillas de texto + delegación de eventos)
// montada dentro de la página /admin de Next.js. Los datos viven en Supabase y se sincronizan en
// tiempo real entre todos los dispositivos del equipo.
import { freeAt as libFreeAt, slotsFor as libSlotsFor, checkCoupon, localNow } from '@/lib/availability';

export function mountAdmin(root, sb, userEmail, onLogout) {

/* ===== utilidades ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const today=()=>localNow().date;
const tm=s=>{const[h,m]=(s||'0:0').split(':').map(Number);return h*60+m};
const ft=m=>Math.floor(m/60)+':'+pad(m%60);
const dl=m=>m>=60?Math.floor(m/60)+(m%60?':'+pad(m%60):'')+' hs':m+' min';
const money=n=>'$ '+Math.round(n||0).toLocaleString('es-AR');
const DN=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const MN=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const wd=s=>(pd(s).getDay()+6)%7;
const dd=s=>{const d=pd(s);return DN[wd(s)].toLowerCase()+' '+pad(d.getDate())+'/'+pad(d.getMonth()+1)};
const clone=o=>JSON.parse(JSON.stringify(o));
const nowStamp=()=>{const d=new Date();return ymd(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const COLORS=['#4646d8','#1e6fd9','#17915a','#c2410c','#a21caf','#0e7490','#b45309','#be123c'];
const METHODS=['Efectivo','Transferencia','Mercado Pago','Débito','Crédito'];
const ROLES=['Socio','Administrativo','Profesional','Cajero'];
const PERMS=['Estar disponible para reserva online','Agendar turnos en su agenda','Editar turnos en su agenda','Cargar cobranzas en sus turnos','Ver datos de contacto clientes','Cargar movimientos de stock','Recibir señas'];
const ST={confirmado:['Confirmado',''],pendiente:['Pendiente','warn'],completado:['Completado','ok'],ausente:['No asistió','gray'],anulado:['Anulado','bad']};
const I={
cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 20c0-3-2-5-5-5"/></svg>',
bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6"/></svg>',
cash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M7 9V4h10v5M8 14h2M14 14h2M8 17h8"/></svg>',
more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l3 6 6 1-4.5 4 1 6L12 17l-5.5 3 1-6L3 10l6-1z"/></svg>',
box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/></svg>',
doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8"/></svg>',
chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18M7 15l4-4 3 3 5-6"/></svg>',
tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
chair:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v9H6zM4 12h16v3H4zM6 15v6M18 15v6"/></svg>',
store:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l2-5h14l2 5M4 9v12h16V9M3 9h18M10 21v-6h4v6"/></svg>',
gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>',
link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
wa:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.6 2.1 1.1 1 2 1.3 2.3 1.4.3.2.5.1.6 0l.9-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>'
};

/* ===== datos ===== */
const COLS=['config','staff','services','clients','appts','novelties','products','stockmov','coupons','resources','stores','wallets','cashmov','templates','invoices'];
const D={};COLS.forEach(c=>D[c]={});
const H=(()=>{const o={};[0,1,2,3,4,5,6].forEach(i=>o[i]={on:i>=1&&i<=5,from:i>=4||i===0?'9:00':'10:00',to:i===0||i===6?'17:00':'19:00'});return o})();
const DEFAULT_CFG={id:'main',name:'Mi negocio',slogan:'',address:'',phone:'',online:true,interval:15,minAdvance:60,maxDays:60,cancelHours:12,policy:'',timezone:'America/Argentina/Buenos_Aires'};
let live=false;
function put(c,o){if(!o.id)o.id=uid();D[c][o.id]=o;sb.from(c).upsert({id:o.id,data:clone(o),updated_at:new Date().toISOString()}).then(({error})=>{if(error){console.error(error);toast('No se pudo guardar: '+error.message)}});schedule();return o}
function del(c,id){delete D[c][id];sb.from(c).delete().eq('id',id).then(({error})=>{if(error)toast('No se pudo borrar: '+error.message)});schedule()}
const all=c=>Object.values(D[c]);
const cfg=()=>D.config.main||DEFAULT_CFG;
let rT=0;function schedule(){cancelAnimationFrame(rT);rT=requestAnimationFrame(render)}

/* ===== lógica ===== */
const clientName=c=>c?((c.first||'')+' '+(c.last||'')).trim()||'Sin nombre':'Cliente eliminado';
const paid=a=>(a.payments||[]).reduce((s,p)=>s+(+p.amount||0),0);
const net=a=>Math.max(0,(+a.price||0)-(+a.discount||0));
const live1=a=>a.status!=='anulado';
const apptsOn=(date,staffId)=>all('appts').filter(a=>a.date===date&&live1(a)&&(!staffId||a.staffId===staffId));
const staffFor=svc=>all('staff').filter(s=>!svc||!svc.staff?.length||svc.staff.includes(s.id));
const AX=()=>({staff:D.staff,services:D.services,appts:all('appts'),novelties:all('novelties'),resources:D.resources,config:cfg()});
const freeAt=(date,start,svc,staffId,ignoreId)=>libFreeAt(AX(),date,start,svc,staffId,ignoreId);
const slotsFor=(date,svc,staffId,ignoreId,pub)=>libSlotsFor(AX(),date,svc,staffId,ignoreId,pub);
const couponFor=(code,svcIds)=>checkCoupon(all('coupons'),code,svcIds,today());
function fillTpl(t,a){const c=a?D.clients[a.clientId]:null;return String(t||'').replace(/\{nombre\}/g,c?.first||'').replace(/\{servicio\}/g,a?.serviceName||'').replace(/\{fecha\}/g,a?dd(a.date):'').replace(/\{hora\}/g,a?.time||'').replace(/\{negocio\}/g,cfg().name)}
const waUrl=(phone,text)=>'https://wa.me/'+String(phone||'').replace(/\D/g,'')+(text?'?text='+encodeURIComponent(text):'');
function lastVisit(cid){const l=all('appts').filter(a=>a.clientId===cid&&live1(a)&&a.date<=today()).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));return l[0]}
function clientStats(cid){const l=all('appts').filter(a=>a.clientId===cid&&live1(a));return{n:l.length,total:l.reduce((s,a)=>s+net(a),0),future:l.filter(a=>a.date>=today()).length,last:lastVisit(cid)}}

/* ===== navegación ===== */
const NAV=[['agenda','Agenda',I.cal],['caja','Caja',I.cash],['clientes','Clientes',I.users],['stock','Stock',I.box],['facturacion','Mi facturación',I.doc],['informes','Informes',I.chart],null,['servicios','Servicios',I.bell],['personal','Personal',I.users],['cupones','Cupones',I.tag],['recursos','Recursos',I.chair],['sucursales','Sucursales',I.store],['config','Configuración',I.gear]];
const route=()=>(location.hash||'#agenda').slice(1).split('-')[0]||'agenda';
function go(r){location.hash=r}
function renderNav(){
  const r=route(),c=cfg();
  $('#side').innerHTML=`<div class="brand"><div class="logo">${esc((c.name||'T')[0])}</div><div><b>${esc(c.name)}</b><small>${c.online?'● Página de reserva online':'○ Reserva online pausada'}</small></div></div>`+
  NAV.map(n=>n?`<a class="nl${r===n[0]?' on':''}" href="#${n[0]}">${n[2]}${n[1]}</a>`:'<h6>Administrar</h6>').join('')+`<a class="nl" href="/" target="_blank" rel="noopener">${I.globe}Página de reserva online ↗</a>`+
  `<div class="sync">${live?'● Sincronizado en tiempo real':'○ Conectando…'}<br>${esc(userEmail)}<br><button class="btn s" data-a="logout" style="margin-top:8px;background:#2c2c36;color:#fff;border-color:#3a3a46">Cerrar sesión</button></div>`;
  $('#tabbar').innerHTML=[['agenda','Agenda',I.cal],['personal','Personal',I.users],['servicios','Servicios',I.bell],['caja','Caja',I.cash]].map(n=>`<a class="tb${r===n[0]?' on':''}" href="#${n[0]}">${n[2]}${n[1]}</a>`).join('')+`<button class="tb" data-a="menu">${I.more}Más</button>`}

/* ===== estado de vistas ===== */
const V={day:today(),view:'list',staff:'',store:'',cq:'',cf:'all',cdays:60,cpage:0,ctab:'clientes',rfrom:addD(today(),-29),rto:today(),cfrom:today(),cto:today(),pubTab:'servicios'};

function render(){
  renderNav();
  const r=route(),m=$('#main');
  const f={agenda:vAgenda,personal:vPersonal,servicios:vServicios,clientes:vClientes,caja:vCaja,stock:vStock,informes:vInformes,facturacion:vFact,cupones:vCupones,recursos:vRecursos,sucursales:vSucursales,config:vConfig}[r]||vAgenda;
  m.innerHTML=f();
  if(WZ)renderWiz();
  if(MF&&curAppt)refreshModal();
}

/* ===== AGENDA ===== */
function vAgenda(){
  const d=V.day,mon=addD(d,-wd(d)),days=[...Array(7)].map((_,i)=>addD(mon,i));
  const stf=all('staff').filter(s=>!V.store||s.storeId===V.store);
  const okS=a=>(!V.staff||a.staffId===V.staff)&&(!V.store||D.staff[a.staffId]?.storeId===V.store);
  const cnt=days.map(x=>all('appts').filter(a=>a.date===x&&live1(a)&&okS(a)).length);
  const list=all('appts').filter(a=>a.date===d&&okS(a)).sort((a,b)=>tm(a.time)-tm(b.time));
  const act=list.filter(live1),tot=act.reduce((s,a)=>s+net(a),0),cob=act.reduce((s,a)=>s+paid(a),0);
  const pm=pd(d);
  let h=`<div class="top"><h1>Agenda</h1><div class="row">${all('stores').length?`<select data-ch="store" style="width:auto"><option value="">Todas las sucursales</option>${all('stores').map(s=>`<option value="${esc(s.id)}"${V.store===s.id?' selected':''}>${esc(s.name)}</option>`).join('')}</select>`:''}${stf.length>1?`<select data-ch="staff" style="width:auto"><option value="">Todo el personal</option>${stf.map(s=>`<option value="${esc(s.id)}"${V.staff===s.id?' selected':''}>${esc(s.name)}</option>`).join('')}</select>`:''}</div></div>
  <p style="text-align:center;font-weight:700;margin:0 0 6px">${MN[pm.getMonth()]} ${pm.getFullYear()} ${d!==today()?`· <button class="btn s" data-a="today">Hoy</button>`:''}</p>
  <div class="week"><button class="arr" data-a="wk" data-v="-7" aria-label="Semana anterior">‹</button>${days.map((x,i)=>`<button data-a="day" data-v="${x}" class="${x===d?'on':''}"><small>${x===today()?'Hoy':DN[i]}</small><b>${pd(x).getDate()}</b></button>`).join('')}<button class="arr" data-a="wk" data-v="7" aria-label="Semana siguiente">›</button></div>
  <div class="cnts"><span></span>${cnt.map(n=>`<span>${n?`<i>${n}</i>`:''}</span>`).join('')}<span></span></div>
  <div class="top"><button class="btn" data-a="link">${I.link}Link</button><div class="row"><div class="seg"><button data-a="view" data-v="list" class="${V.view==='list'?'on':''}">Lista</button><button data-a="view" data-v="grid" class="${V.view==='grid'?'on':''}">Grilla</button></div><button class="btn p" data-a="new">${I.plus}Nuevo turno</button></div></div>`;
  if(V.view==='grid'){
    const cols=V.staff?stf.filter(s=>s.id===V.staff):stf;let mn=24*60,mx=0;
    cols.forEach(s=>{const hh=s.hours?.[wd(d)];if(hh?.on){mn=Math.min(mn,tm(hh.from));mx=Math.max(mx,tm(hh.to))}});
    list.forEach(a=>{mn=Math.min(mn,tm(a.time));mx=Math.max(mx,tm(a.time)+(+a.dur))});
    if(mx<=mn){mn=9*60;mx=19*60}mn=Math.floor(mn/60)*60;mx=Math.ceil(mx/60)*60;const px=56/60,top=34;
    h+=`<div class="scroll"><div class="tl" style="--n:${cols.length};height:${(mx-mn)*px+top}px"><div class="hcol">${[...Array((mx-mn)/60+1)].map((_,i)=>`<div style="top:${i*56+top-8}px">${ft(mn+i*60)}</div>`).join('')}</div>${cols.map(s=>`<div class="scol" data-a="gridnew" data-s="${esc(s.id)}" data-mn="${mn}" style="background-position:0 ${top}px"><div class="hd">${esc(s.name)}</div>${all('novelties').filter(n=>(n.staffId===s.id||n.staffId==='all')&&d>=n.from&&d<=(n.to||n.from)).map(n=>{const a=n.allDay?mn:tm(n.start),b=n.allDay?mx:tm(n.end);return`<div class="nov" style="top:${(a-mn)*px+top}px;height:${(b-a)*px}px">${esc(n.reason||'Bloqueo')}</div>`}).join('')}${list.filter(a=>a.staffId===s.id&&live1(a)).map(a=>`<div class="blk" data-a="open" data-v="${esc(a.id)}" style="top:${(tm(a.time)-mn)*px+top}px;height:${Math.max(20,(+a.dur)*px-2)}px;background:${a.status==='ausente'?'#8a8a96':esc(s.color||'#4646d8')}"><b>${esc(a.time)}</b> ${esc(clientName(D.clients[a.clientId]))}<br>${esc(a.serviceName)}</div>`).join('')}</div>`).join('')}</div></div><p class="note">Tocá un espacio libre de la grilla para agendar en ese horario.</p>`;
  }else{
    h+=list.length?`<div class="list">${list.map(apptCard).join('')}</div>`:`<div class="card empty">No hay turnos para este día.<br><br><button class="btn p" data-a="new">${I.plus}Agendar un turno</button></div>`;
  }
  h+=`<div class="sum"><div class="stat"><span>Turnos (${act.length})</span><b>${money(tot)}</b></div><div class="stat"><span>Cobrado</span><b>${money(cob)}</b></div><div class="stat"><span>Pendiente</span><b>${money(tot-cob)}</b></div></div>`;
  return h}
function apptCard(a){const c=D.clients[a.clientId],s=D.staff[a.staffId],st=ST[a.status]||ST.confirmado,p=paid(a);
  return`<div class="card appt ${esc(a.status)}" data-a="open" data-v="${esc(a.id)}" style="border-left-color:${esc(s?.color||'#4646d8')}"><div class="who"><span class="av" style="background:${esc(s?.color||'#888')}">${esc(clientName(c)[0])}</span><b>${esc(clientName(c))}</b>${a.status!=='confirmado'?`<span class="chip ${st[1]}">${st[0]}</span>`:''}${a.source==='online'?'<span class="chip">Online</span>':''}</div><div class="tm">${esc(a.time)}</div><div class="mut">${esc(a.serviceName)} (${dl(+a.dur)}) · ${esc(s?.name||'')}</div><div class="num mut">${p>=net(a)&&net(a)>0?'<span class="chip ok">Pagado</span>':money(net(a))}</div></div>`}

/* ===== DETALLE DE TURNO ===== */
let MT='detalle',payOpen=false,confirmX='';
function openAppt(id){MT='detalle';payOpen=false;confirmX='';modal(()=>apptModal(id))}
function apptModal(id){const a=D.appts[id];if(!a)return'<p>El turno ya no existe.</p><button class="btn" data-a="close">Cerrar</button>';
  const c=D.clients[a.clientId],s=D.staff[a.staffId],st=ST[a.status]||ST.confirmado;
  const tabs=[['detalle','Detalle'],['adjuntos','Adjuntos'],['comentarios','Comentarios'],['ediciones','Ediciones'],['factura','Factura']];
  let h=`<div class="mtabs">${tabs.map(t=>`<button data-a="mt" data-v="${t[0]}" class="${MT===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>`;
  if(MT==='detalle'){
    h+=`<div class="kv"><span class="av" style="background:${esc(s?.color||'#888')}">${esc(clientName(c)[0])}</span><b>${esc(clientName(c))}</b><span class="chip ${st[1]}">${st[0]}</span>
    <span>${I.wa.replace('<svg','<svg width="20" style="color:#1fa855"')}</span>${c?.phone?`<a href="${waUrl(c.phone,fillTpl(D.templates.rec?.text,a))}" target="_blank" rel="noopener">Iniciar chat · ${esc(c.phone)}</a>`:'<span class="mut">Sin teléfono</span>'}<b class="num">${dd(a.date)}</b>
    <span><svg width="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></span><span>${esc(cfg().address)}</span><b class="num">${esc(a.time)} hs</b>
    <span style="width:18px;display:inline-block">${I.bell}</span><span>${esc(a.serviceName)} <span class="mut">(${dl(+a.dur)}) · ${esc(s?.name||'')}</span></span><b class="num">${money(a.price)}</b>
    ${a.discount?`<span></span><span class="mut">Descuento ${a.coupon?'cupón '+esc(a.coupon):''}</span><b class="num">− ${money(a.discount)}</b>`:''}
    <span style="width:18px;display:inline-block">${I.star}</span>${c?.phone?`<a href="${waUrl(c.phone,fillTpl(D.templates.res?.text,a))}" target="_blank" rel="noopener">Solicitar reseña</a>`:'<span class="mut">Reseña</span>'}<span class="stars">${[1,2,3,4,5].map(n=>`<button data-a="rate" data-v="${n}" class="${(a.rating||0)>=n?'on':''}" aria-label="${n} estrellas">★</button>`).join('')}</span></div>
    ${a.notes?`<p class="card" style="margin:12px 0 0"><b>Aclaraciones:</b> ${esc(a.notes)}</p>`:''}
    <div class="row" style="margin:18px 0 8px"><h2 style="margin:0">Pagos realizados</h2><button class="btn s" data-a="payopen">${I.plus}Nuevo pago</button></div>
    ${(a.payments||[]).length?`<table><tbody>${a.payments.map(p=>`<tr><td>${esc(p.date.split('-').reverse().join('/'))}</td><td>${esc(p.method)}<br><span class="mut">${esc(D.wallets[p.walletId]?.name||'')}</span></td><td class="num">${money(p.amount)}</td><td><button class="btn s" data-a="paydel" data-v="${esc(p.id)}" aria-label="Borrar pago">✕</button></td></tr>`).join('')}<tr><td colspan="2"><b>Saldo</b></td><td class="num"><b>${money(net(a)-paid(a))}</b></td><td></td></tr></tbody></table>`:'<p class="mut">Aún no se ha realizado ningún pago.</p>'}
    ${payOpen?`<form class="card fg" id="payf" style="margin-top:10px"><div class="fg2"><label class="f">Monto<input name="amount" type="number" min="1" step="1" required value="${Math.max(0,net(a)-paid(a))}"></label><label class="f">Medio de pago<select name="method">${METHODS.map(m=>`<option>${m}</option>`).join('')}</select></label><label class="f">Caja<select name="walletId">${all('wallets').map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label></div><div class="row"><span></span><div class="row"><button type="button" class="btn" data-a="payclose">Cancelar</button><button class="btn p">Registrar pago</button></div></div></form>`:''}
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));margin-top:16px">
    ${a.status==='anulado'||a.status==='ausente'?`<button class="btn p" data-a="st" data-v="confirmado">Reactivar</button>`:`<button class="btn p" data-a="edit">Editar</button><button class="btn k" data-a="st" data-v="ausente">No asistió</button>${a.status==='pendiente'?'<button class="btn" data-a="st" data-v="confirmado">Confirmar</button>':''}${confirmX==='anular'?'<button class="btn d" data-a="st" data-v="anulado">Sí, anular turno</button>':'<button class="btn d" data-a="askanular">Anular</button>'}`}</div>
    ${confirmX==='borrar'?'<button class="btn d" style="width:100%;margin-top:8px" data-a="apdel">Sí, borrar definitivamente</button>':''}
    <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" data-a="close">Cerrar</button></div>
    <p class="note row" style="margin-top:10px"><span>${a.source==='online'?'Reservado online':'Agendado desde la agenda'} · ${esc(a.created||'')}</span><button class="btn s" data-a="askborrar">Borrar</button></p>`;
  }else if(MT==='adjuntos'){
    h+=`<h2>Archivos del turno</h2><p class="note">Guardá fotos de referencia o del resultado (imágenes de hasta 600 KB).</p><input type="file" id="attf" accept="image/*"><div class="grid2" style="margin-top:12px">${(a.attachments||[]).map((f,i)=>`<div class="card"><img src="${f.data.startsWith('data:image/')?esc(f.data):''}" alt="${esc(f.name)}" style="width:100%;border-radius:8px"><div class="row"><span class="mut">${esc(f.name)}</span><button class="btn s" data-a="attdel" data-v="${i}">Quitar</button></div></div>`).join('')||'<p class="mut">Sin archivos todavía.</p>'}</div>`;
  }else if(MT==='comentarios'){
    h+=`<h2>Comentarios internos</h2><form id="comf" class="fg"><textarea name="t" placeholder="Fórmula de color, preferencias, observaciones…" required></textarea><button class="btn p">Agregar comentario</button></form><div class="list" style="margin-top:12px">${(a.comments||[]).slice().reverse().map(x=>`<div class="card"><div class="mut">${esc(x.t)}</div>${esc(x.text)}</div>`).join('')||'<p class="mut">Sin comentarios.</p>'}</div>`;
  }else if(MT==='ediciones'){
    h+=`<h2>Turno actual</h2><div class="card"><b>${esc(clientName(c))}</b> · ${esc(a.serviceName)} · ${dd(a.date)} ${esc(a.time)}</div><h2 style="margin-top:16px">Historial de cambios</h2><div class="list">${(a.history||[]).slice().reverse().map(x=>`<div class="card"><div class="mut">${esc(x.t)}</div>${esc(x.text)}</div>`).join('')||'<p class="mut">Este turno nunca fue editado.</p>'}</div>`;
  }else{
    const inv=all('invoices').find(i=>i.apptId===a.id);
    h+=inv?invoiceHtml(inv):`<h2>Comprobante</h2><p class="mut">Generá un comprobante interno numerado con el detalle del servicio y los pagos. No reemplaza a la factura electrónica de ARCA.</p><button class="btn p" data-a="mkinv">Generar comprobante</button>`;
  }
  return h}
function invoiceHtml(inv){return`<div class="card" id="invbox"><div class="row"><b>${esc(cfg().name)}</b><b>Comprobante N° ${pad(inv.number).padStart(6,'0')}</b></div><p class="mut">${esc(cfg().address)} · ${esc(inv.date)}</p><p><b>Cliente:</b> ${esc(inv.client)}</p><table><tbody><tr><td>${esc(inv.item)}</td><td class="num">${money(inv.price)}</td></tr>${inv.discount?`<tr><td>Descuento</td><td class="num">− ${money(inv.discount)}</td></tr>`:''}<tr><td><b>Total</b></td><td class="num"><b>${money(inv.total)}</b></td></tr><tr><td>Pagado</td><td class="num">${money(inv.paid)}</td></tr></tbody></table></div><button class="btn" style="margin-top:10px" data-a="copyinv" data-v="${esc(inv.id)}">Copiar texto del comprobante</button>`}
function apptUpdate(fn,msg){const a=clone(D.appts[curAppt]);fn(a);if(msg)(a.history=a.history||[]).push({t:nowStamp(),text:msg});a.status=autoStatus(a);put('appts',a)}
function autoStatus(a){if(a.status==='anulado'||a.status==='ausente'||a.status==='pendiente')return a.status;return net(a)>0&&paid(a)>=net(a)?'completado':'confirmado'}
let curAppt='';

/* ===== MODAL ===== */
let MF=null;
function modal(fn,wide){MF=fn;let ov=$('#ov');if(!ov){ov=document.createElement('div');ov.id='ov';ov.className='ov';ov.innerHTML='<div class="md" role="dialog" aria-modal="true"></div>';document.body.appendChild(ov);ov.addEventListener('mousedown',e=>{if(e.target===ov)closeModal()})}ov.firstChild.className='md'+(wide?' wide':'');refreshModal()}
function refreshModal(){const ov=$('#ov');if(ov&&MF){const st=ov.firstChild.scrollTop;ov.firstChild.innerHTML=MF();ov.firstChild.scrollTop=st;bindModal()}}
function closeModal(){$('#ov')?.remove();MF=null;curAppt=''}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2600)}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Copiado')}catch(e){modal(()=>`<h2>Copiá este texto</h2><textarea readonly style="min-height:160px">${esc(t)}</textarea><button class="btn" data-a="close" style="margin-top:10px">Cerrar</button>`)}}
function bindModal(){
  const pf=$('#payf');if(pf)pf.onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(pf));apptUpdate(a=>{(a.payments=a.payments||[]).push({id:uid(),amount:+f.amount,method:f.method,walletId:f.walletId,date:today()})},'Pago registrado: '+money(f.amount)+' ('+f.method+')');payOpen=false};
  const cf=$('#comf');if(cf)cf.onsubmit=e=>{e.preventDefault();const t=new FormData(cf).get('t');apptUpdate(a=>{(a.comments=a.comments||[]).push({t:nowStamp(),text:t})})};
  const af=$('#attf');if(af)af.onchange=()=>{const f=af.files[0];if(!f)return;if(f.size>600*1024){toast('La imagen supera 600 KB');return}const r=new FileReader();r.onload=()=>apptUpdate(a=>{(a.attachments=a.attachments||[]).push({name:f.name,data:r.result})},'Archivo adjuntado: '+f.name);r.readAsDataURL(f)};
  document.querySelectorAll('#ov form[data-save]').forEach(fm=>fm.onsubmit=e=>{e.preventDefault();SAVERS[fm.dataset.save](fm)});
}

/* ===== ASISTENTE DE TURNO (admin y público) ===== */
let WZ=null;
function startWiz(o){WZ=Object.assign({pub:false,step:'client',items:[],cur:{},clientId:'',coupon:null,code:'',notes:'',msg:'',month:false,q:'',newClient:false},o);if(WZ.pub)WZ.step='service';if(WZ.clientId&&!WZ.pub)WZ.step='service';renderWiz()}
function wizTotal(){return WZ.items.reduce((s,i)=>s+(+D.services[i.serviceId]?.price||0),0)}
function wizDiscount(){const c=WZ.coupon;if(!c)return 0;const base=WZ.items.filter(i=>!c.services?.length||c.services.includes(i.serviceId)).reduce((s,i)=>s+(+D.services[i.serviceId]?.price||0),0);return c.kind==='pct'?Math.round(base*(+c.value)/100):Math.min(base,+c.value)}
function renderWiz(){
  let el=$('#wiz');if(!el){el=document.createElement('div');el.id='wiz';el.className='wiz';document.body.appendChild(el)}
  const W=WZ,cl=D.clients[W.clientId],titles={client:'Agendando turno',service:'Elegir servicio',staff:'Elegir profesional',datetime:'Elegir fecha y hora',review:W.pub?'Tus datos':'Confirmar reserva',done:'¡Turno reservado!'};
  let b='';
  if(W.step==='client'){
    const q=W.q.toLowerCase(),res=q?all('clients').filter(c=>[clientName(c),c.email,c.phone,c.dni].join(' ').toLowerCase().includes(q)).slice(0,20):all('clients').map(c=>[c,clientStats(c.id).n]).sort((x,y)=>y[1]-x[1]).slice(0,8).map(x=>x[0]);
    b=W.newClient?clientForm({},'wizclient'):`<label class="f">Buscar cliente existente<input id="wq" value="${esc(W.q)}" placeholder="Nombre, email, teléfono o DNI…" autocomplete="off"></label><h2 style="margin-top:16px">${q?'Resultados':'Clientes frecuentes'}</h2><div class="list">${res.map(c=>`<button class="card pick" data-a="wclient" data-v="${esc(c.id)}"><span><b>${esc(clientName(c))}</b><br><span class="mut">${esc(c.phone||c.email||'')}</span></span><span>›</span></button>`).join('')||'<p class="mut">Sin resultados.</p>'}</div><h2 style="margin-top:18px">¿Es un cliente nuevo?</h2><button class="btn p" style="width:100%" data-a="wnewc">Crear nuevo cliente</button>`;
  }else if(W.step==='service'){
    const svcs=all('services').filter(s=>!W.pub||s.online!==false).sort((a,b)=>(a.order??0)-(b.order??0));
    b=`<div class="list">${svcs.map(s=>`<button class="card pick" data-a="wsvc" data-v="${esc(s.id)}"><span><b>${esc(s.name)}</b><br><span class="mut">${esc(s.mode||'Presencial')} · ${dl(+s.dur)}</span>${W.pub&&s.desc?`<br><span class="note">${esc(s.desc)}</span>`:''}</span><b class="num">${money(s.price)}</b></button>`).join('')||'<p class="mut">No hay servicios cargados.</p>'}</div>`;
  }else if(W.step==='staff'){
    const svc=D.services[W.cur.serviceId],l=staffFor(svc).filter(s=>!W.pub||(s.perms||[]).includes(PERMS[0]));
    b=`<div class="list">${l.length>1?`<button class="card pick" data-a="wstaff" data-v="any"><b>Cualquier profesional</b><span>›</span></button>`:''}${l.map(s=>`<button class="card pick" data-a="wstaff" data-v="${esc(s.id)}"><span class="row" style="justify-content:flex-start"><span class="av" style="background:${esc(s.color)}">${esc(s.name[0])}</span><b>${esc(s.name)}</b></span><span>›</span></button>`).join('')||'<p class="mut">Ningún profesional ofrece este servicio.</p>'}</div>`;
  }else if(W.step==='datetime'){
    const svc=D.services[W.cur.serviceId],d=W.cur.date||today();
    const has=x=>slotsFor(x,svc,W.cur.staffId,W.editId,W.pub).length>0;
    let cal='';
    if(W.month){const p=pd(d),first=new Date(p.getFullYear(),p.getMonth(),1),off=(first.getDay()+6)%7,n=new Date(p.getFullYear(),p.getMonth()+1,0).getDate();
      cal=`<div class="row" style="margin-bottom:8px"><button class="btn s" data-a="wmon" data-v="-1">‹</button><b>${MN[p.getMonth()]} ${p.getFullYear()}</b><button class="btn s" data-a="wmon" data-v="1">›</button></div><div class="mon">${DN.map(x=>`<span class="mut" style="text-align:center">${x}</span>`).join('')}${'<span></span>'.repeat(off)}${[...Array(n)].map((_,i)=>{const x=ymd(new Date(p.getFullYear(),p.getMonth(),i+1));return`<button data-a="wday" data-v="${x}" class="${x===W.cur.date?'on':has(x)?'av1':''}">${i+1}</button>`}).join('')}</div>`;
    }else{const mon=addD(d,-wd(d));cal=`<div class="wk2"><button class="arr" data-a="wwk" data-v="-7">‹</button>${[...Array(7)].map((_,i)=>{const x=addD(mon,i);return`<button data-a="wday" data-v="${x}" class="${x===W.cur.date?'on':has(x)?'av1':''}"><small>${DN[i]}</small><br><b>${pd(x).getDate()}</b></button>`}).join('')}<button class="arr" data-a="wwk" data-v="7">›</button></div>`}
    const sl=W.cur.date?slotsFor(W.cur.date,svc,W.cur.staffId,W.editId,W.pub):[];
    const grp=(t,l)=>l.length?`<h2>${t}</h2><div class="slots">${l.map(x=>`<button data-a="wtime" data-v="${ft(x.t)}" data-w="${esc(x.who)}" class="${W.cur.time===ft(x.t)?'on':''}">${ft(x.t)}</button>`).join('')}</div>`:'';
    b=`<div class="row" style="margin-bottom:10px"><b>${MN[pd(d).getMonth()]}</b><span class="row"><button class="btn s" data-a="wfirst">1er día con disponibilidad</button><button class="btn s" data-a="wmtoggle">${W.month?'Vista semanal':'Vista mensual'}</button></span></div>${cal}<div style="margin-top:16px">${W.cur.date?(sl.length?grp('Por la mañana',sl.filter(x=>x.t<720))+grp('Por la tarde',sl.filter(x=>x.t>=720)):'<p class="empty">No hay horarios disponibles este día.</p>'):'<div class="empty"><b>Primero elegí un día</b><br>Seleccioná una fecha para ver los horarios disponibles.</div>'}</div>`;
  }else if(W.step==='review'){
    const tot=wizTotal(),dis=wizDiscount();
    b=`<div class="row"><h2 style="margin:0">Turno a reservar</h2><b style="color:var(--acc);font-size:20px">${money(tot-dis)}</b></div>${!W.pub?`<div class="card row" style="margin:12px 0"><b>${esc(clientName(cl))}</b><button class="btn s" data-a="wchgc">Cambiar</button></div>`:''}
    <div class="list" style="margin-top:10px">${W.items.map((it,i)=>{const s=D.services[it.serviceId],st=D.staff[it.staffId];return`<div class="card"><div class="row"><b>${esc(st?.name||'')}</b><b class="num">${dd(it.date)} · ${esc(it.time)}</b></div><div class="row"><span>${esc(s?.name)} <span class="mut">(${dl(+s?.dur)})</span></span><b class="num">${money(s?.price)}</b></div><div class="row"><span class="mut">${esc(cfg().address)}</span>${W.editId?'':`<button class="btn s" data-a="wdelit" data-v="${i}" aria-label="Quitar servicio">Quitar</button>`}</div></div>`}).join('')}</div>
    ${W.editId?'':`<div class="card" style="margin-top:12px"><form id="cupf" class="row"><input name="code" placeholder="Código de descuento" value="${esc(W.code)}" style="flex:1"><button class="btn">Aplicar</button></form>${W.coupon?`<p class="chip ok" style="margin-top:8px">Cupón ${esc(W.coupon.code)}: − ${money(dis)}</p>`:''}${W.msg?`<p class="chip bad" style="margin-top:8px">${esc(W.msg)}</p>`:''}</div>`}
    <label class="f" style="margin-top:12px">Aclaraciones (opcional)<textarea id="wnotes">${esc(W.notes)}</textarea></label>
    ${W.pub&&!W.editId?`<h2 style="margin-top:16px">Tus datos</h2><form id="pubf" class="fg">${clientFields({})}<p class="note">${esc(cfg().policy||'')}</p></form>`:''}
    ${W.editId?'':`<button class="btn" style="width:100%;margin-top:12px" data-a="wmore">${I.plus}Añadir otro servicio</button>`}`;
  }else if(W.step==='done'){
    const a=D.appts[W.doneIds?.[0]];
    b=`<div class="card" style="text-align:center"><h1>¡Listo, ${esc(D.clients[a?.clientId]?.first||'')}!</h1><p>Tu turno quedó reservado en <b>${esc(cfg().name)}</b>.</p><div class="list" style="text-align:left">${(W.doneIds||[]).map(id=>{const x=D.appts[id];return x?`<div class="card"><b>${esc(x.serviceName)}</b><br>${dd(x.date)} · ${esc(x.time)} hs · ${esc(D.staff[x.staffId]?.name||'')}</div>`:''}).join('')}</div><p>Código para gestionar tu turno: <b style="font-size:22px;letter-spacing:2px">${esc(a?.token||'')}</b></p><p class="note">Guardalo: con este código podés cancelar o reprogramar desde la página de reservas.</p><button class="btn p" data-a="wclose">Volver</button></div>`;
  }
  const curSvc=D.services[W.cur.serviceId];
  const foot=W.step==='datetime'?`<div class="wf"><div><b>${esc(W.pub?curSvc?.name:clientName(cl))}</b><small>${W.items.length+1} servicio${W.items.length?'s':''} · ${money(wizTotal()+(+curSvc?.price||0))}</small></div><button class="btn p" data-a="wnext" ${W.cur.time?'':'disabled'}>Continuar</button></div>`:W.step==='review'?`<div class="wf"><div><b>${W.items.length} servicio${W.items.length>1?'s':''}</b><small>Total ${money(wizTotal()-wizDiscount())}</small></div><button class="btn p" data-a="wbook" ${W.items.length?'':'disabled'}>${W.editId?'Guardar cambios':'Reservar turno'}</button></div>`:'';
  el.innerHTML=`<div class="wh"><button data-a="wback" aria-label="Volver">←</button><h2>${titles[W.step]}</h2><button data-a="wclose" aria-label="Cerrar">✕</button></div><div class="wb">${b}</div>${foot}`;
  const wq=$('#wq');if(wq){wq.oninput=()=>{W.q=wq.value;const p=wq.selectionStart;renderWiz();const n=$('#wq');n.focus();n.setSelectionRange(p,p)}}
  const cf=$('#cupf');if(cf)cf.onsubmit=e=>{e.preventDefault();W.code=new FormData(cf).get('code');const[c,m]=couponFor(W.code,W.items.map(i=>i.serviceId));W.coupon=c;W.msg=m;W.notes=$('#wnotes')?.value||'';renderWiz()};
  const wn=$('#wnotes');if(wn)wn.oninput=()=>W.notes=wn.value;
  el.querySelectorAll('form[data-save]').forEach(fm=>fm.onsubmit=e=>{e.preventDefault();SAVERS[fm.dataset.save](fm)});
}
function wizBack(){const W=WZ,ord=W.pub?['service','staff','datetime','review']:['client','service','staff','datetime','review'];if(W.step==='client'&&W.newClient){W.newClient=false;return renderWiz()}let i=ord.indexOf(W.step);if(i<=0||W.step==='done')return closeWiz();let p=ord[i-1];if(p==='staff'&&staffFor(D.services[W.cur.serviceId]).length<2)p='service';if(W.editId&&p==='client')return closeWiz();W.step=p;renderWiz()}
function closeWiz(){$('#wiz')?.remove();WZ=null;render()}
function wizBook(){
  const W=WZ;
  if(W.editId){const it=W.items[0],a=clone(D.appts[W.editId]),s=D.services[it.serviceId],old=`${a.serviceName} ${dd(a.date)} ${a.time}`;
    Object.assign(a,{clientId:W.clientId,serviceId:it.serviceId,serviceName:s.name,staffId:it.staffId,date:it.date,time:it.time,dur:+s.dur,block:+s.block||+s.dur,price:+s.price,notes:W.notes});
    (a.history=a.history||[]).push({t:nowStamp(),text:`Editado: ${old} → ${s.name} ${dd(it.date)} ${it.time}`});put('appts',a);toast('Turno actualizado');closeWiz();return}
  let cid=W.clientId;
  if(W.pub){const fm=$('#pubf');if(!fm)return;if(!fm.reportValidity())return;const f=Object.fromEntries(new FormData(fm));const ex=all('clients').find(c=>(f.phone&&c.phone&&c.phone.replace(/\D/g,'')===f.phone.replace(/\D/g,''))||(f.email&&c.email&&c.email.toLowerCase()===f.email.toLowerCase()));const c=ex?Object.assign(clone(ex),{first:f.first||ex.first,last:f.last||ex.last,email:f.email||ex.email,phone:f.phone||ex.phone}):{first:f.first,last:f.last,email:f.email,phone:f.phone,created:today()};cid=put('clients',c).id}
  for(const it of W.items){const s=D.services[it.serviceId];if(!freeAt(it.date,tm(it.time),s,it.staffId)){toast('El horario de '+s.name+' ya no está disponible. Elegí otro.');return}}
  const dis=wizDiscount(),tot=wizTotal(),tok=Math.random().toString(36).slice(2,8).toUpperCase(),grp=uid(),ids=[];let left=dis;
  W.items.forEach((it,i)=>{const s=D.services[it.serviceId];const applies=W.coupon&&(!W.coupon.services?.length||W.coupon.services.includes(s.id));let d=0;if(applies&&left>0){d=W.coupon.kind==='pct'?Math.round(+s.price*(+W.coupon.value)/100):Math.min(left,+s.price);left-=d}
    ids.push(put('appts',{clientId:cid,serviceId:s.id,serviceName:s.name,staffId:it.staffId,date:it.date,time:it.time,dur:+s.dur,block:+s.block||+s.dur,price:+s.price,discount:d,coupon:applies?W.coupon.code:'',status:'confirmado',notes:W.notes,payments:[],comments:[],history:[],attachments:[],source:W.pub?'online':'agenda',created:nowStamp(),token:tok,group:grp}).id)});
  if(W.coupon){const c=clone(W.coupon);c.uses=(+c.uses||0)+1;put('coupons',c)}
  if(W.pub){W.step='done';W.doneIds=ids;renderWiz()}else{toast('Turno agendado');V.day=W.items[0].date;closeWiz()}
}

/* ===== formularios de cliente ===== */
function clientFields(c){return`<div class="fg2"><label class="f">Nombre/s<input name="first" required value="${esc(c.first)}"></label><label class="f">Apellido/s<input name="last" value="${esc(c.last)}"></label><label class="f">Email<input name="email" type="email" value="${esc(c.email)}"></label><label class="f">WhatsApp (código + número)<input name="phone" type="tel" placeholder="221 555 0000" value="${esc(c.phone)}"></label></div>`}
function clientForm(c,saver){return`<form class="fg" data-save="${saver}"><h2>${c.id?'Editar cliente':'Creando cliente'}</h2>${clientFields(c)}<details${c.address||c.dni?' open':''}><summary style="cursor:pointer;font-weight:700;min-height:36px">Datos adicionales</summary><div class="fg2" style="margin-top:8px"><label class="f">Domicilio<input name="address" value="${esc(c.address)}"></label><label class="f">Fecha de nacimiento<input name="birth" type="date" value="${esc(c.birth)}"></label><label class="f">DNI<input name="dni" value="${esc(c.dni)}"></label><label class="f">Género<select name="gender">${['','Masculino','Femenino','Otro'].map(g=>`<option${c.gender===g?' selected':''}>${g}</option>`).join('')}</select></label></div><label class="f" style="margin-top:8px">Notas<textarea name="notes">${esc(c.notes)}</textarea></label></details><input type="hidden" name="id" value="${esc(c.id||'')}"><div class="row"><button type="button" class="btn" data-a="${saver==='wizclient'?'wcancelc':'close'}">Cancelar</button><button class="btn p">${c.id?'Guardar cambios':'Crear cliente'}</button></div></form>`}

/* ===== SAVERS ===== */
const fd=fm=>Object.fromEntries(new FormData(fm));
const SAVERS={
wizclient(fm){const f=fd(fm);delete f.id;f.created=today();const c=put('clients',f);WZ.clientId=c.id;WZ.newClient=false;WZ.step='service';renderWiz()},
client(fm){const f=fd(fm);const c=f.id?Object.assign(clone(D.clients[f.id]),f):Object.assign(f,{created:today()});if(!f.id)delete c.id;put('clients',c);closeModal();toast('Cliente guardado')},
service(fm){const f=fd(fm),o=f.id?clone(D.services[f.id]):{order:all('services').length};Object.assign(o,{name:f.name,price:+f.price||0,dur:(+f.dh||0)*60+(+f.dm||0),block:(+f.bh||0)*60+(+f.bm||0),mode:f.mode,type:f.type,desc:f.desc,notes:f.notes,online:!!f.online,deposit:+f.deposit||0,resourceId:f.resourceId,staff:[...fm.querySelectorAll('[name=staffsel]:checked')].map(x=>x.value)});if(!o.dur){toast('Indicá la duración');return}if(!o.block)o.block=o.dur;put('services',o);closeModal();toast('Servicio guardado')},
staff(fm){const f=fd(fm),o=f.id?clone(D.staff[f.id]):{color:COLORS[all('staff').length%COLORS.length]};o.name=f.name;o.phone=f.phone;o.color=f.color;o.storeId=f.storeId;o.roles=[...fm.querySelectorAll('[name=role]:checked')].map(x=>x.value);o.perms=[...fm.querySelectorAll('[name=perm]:checked')].map(x=>x.value);o.pay={method:f.pay,pct:+f.pct||0,fixed:+f.fixed||0};o.hours={};for(let i=0;i<7;i++)o.hours[i]={on:!!f['on'+i],from:f['f'+i]||'9:00',to:f['t'+i]||'18:00'};o.services=[...fm.querySelectorAll('[name=svc]:checked')].map(x=>x.value);
  put('staff',o);all('services').forEach(s=>{const has=(s.staff||[]).includes(o.id),want=o.services.includes(s.id);if(has!==want){const c=clone(s);c.staff=want?[...(c.staff||[]),o.id]:c.staff.filter(x=>x!==o.id);put('services',c)}});closeModal();toast('Integrante guardado')},
novelty(fm){const f=fd(fm);f.allDay=!!f.allDay;if(!f.to)f.to=f.from;delete f.id;put('novelties',f);refreshModal();toast('Bloqueo agregado')},
product(fm){const f=fd(fm),o=f.id?clone(D.products[f.id]):{stock:0};Object.assign(o,{name:f.name,sku:f.sku,price:+f.price||0,cost:+f.cost||0,min:+f.min||0});if(!f.id)o.stock=+f.stock||0;put('products',o);closeModal()},
stockmov(fm){const f=fd(fm),p=clone(D.products[f.productId]);if(!p)return;const q=+f.qty||0,sign=f.kind==='Entrada'?1:-1;p.stock=(+p.stock||0)+sign*q;put('products',p);put('stockmov',{productId:p.id,kind:f.kind,qty:q,date:today(),note:f.note,amount:f.kind==='Venta'?q*(+p.price):0});if(f.kind==='Venta'&&f.walletId)put('cashmov',{kind:'Ingreso',amount:q*(+p.price),walletId:f.walletId,method:f.method,concept:'Venta: '+q+' × '+p.name,date:today()});closeModal();toast('Movimiento registrado')},
coupon(fm){const f=fd(fm),o=f.id?clone(D.coupons[f.id]):{uses:0};Object.assign(o,{code:f.code.trim().toUpperCase(),kind:f.kind,value:+f.value||0,until:f.until,max:+f.max||0,active:!!f.active,services:[...fm.querySelectorAll('[name=svc]:checked')].map(x=>x.value)});put('coupons',o);closeModal()},
resource(fm){const f=fd(fm),o=f.id?clone(D.resources[f.id]):{};o.name=f.name;o.qty=+f.qty||1;put('resources',o);const sel=[...fm.querySelectorAll('[name=svc]:checked')].map(x=>x.value);all('services').forEach(s=>{const want=sel.includes(s.id),has=s.resourceId===o.id;if(want!==has){const c=clone(s);c.resourceId=want?o.id:'';put('services',c)}});closeModal()},
store(fm){const f=fd(fm),o=f.id?clone(D.stores[f.id]):{};Object.assign(o,{name:f.name,address:f.address,phone:f.phone});put('stores',o);closeModal()},
wallet(fm){const f=fd(fm);put('wallets',{name:f.name});closeModal()},
cashmov(fm){const f=fd(fm);put('cashmov',{kind:f.kind,amount:+f.amount||0,walletId:f.walletId,method:f.method,concept:f.concept,date:f.date||today()});closeModal()},
template(fm){const f=fd(fm),o=f.id?clone(D.templates[f.id]):{};o.name=f.name;o.text=f.text;put('templates',o);closeModal()},
config(fm){const f=fd(fm),o=clone(cfg());Object.assign(o,f,{online:!!f.online,interval:+f.interval||15,minAdvance:+f.minAdvance||0,maxDays:+f.maxDays||60,cancelHours:+f.cancelHours||0,id:'main'});put('config',o);toast('Configuración guardada')},
manage(fm){const code=fd(fm).code.trim().toUpperCase();const l=all('appts').filter(a=>a.token===code&&live1(a));if(!l.length){toast('No encontramos turnos activos con ese código');return}modal(()=>manageView(code))},
};

/* ===== PERSONAL ===== */
function hoursSummary(s){const g=[];for(let i=0;i<7;i++){const h=s.hours?.[i];if(!h?.on)continue;const k=h.from+'–'+h.to,l=g[g.length-1];if(l&&l.k===k&&l.e===i-1){l.e=i}else g.push({k,s:i,e:i})}return g.map(x=>`<div class="row" style="gap:8px;justify-content:flex-end"><b style="font-size:13px">${DN[x.s]}${x.e>x.s?(x.e===x.s+1?', ':'–')+DN[x.e]:''}</b><span class="mut num">${x.k}</span></div>`).join('')}
function vPersonal(){return`<div class="top"><h1>Personal</h1><button class="btn p" data-a="staffedit">${I.plus}Añadir integrante</button></div><div class="list">${all('staff').map(s=>`<button class="card pick" data-a="staffmenu" data-v="${esc(s.id)}" style="border-left:4px solid ${esc(s.color)}"><span class="row" style="justify-content:flex-start"><span class="av" style="background:${esc(s.color)}">${esc(s.name[0])}</span><span><b>${esc(s.name)}</b><br><span class="mut">${esc((s.roles||[]).join(' · '))}${s.storeId&&D.stores[s.storeId]?' · '+esc(D.stores[s.storeId].name):''}</span></span></span><span>${hoursSummary(s)||'<span class="mut">Sin horarios</span>'}</span></button>`).join('')||'<div class="card empty">Todavía no cargaste integrantes.</div>'}</div>`}
function staffMenu(id){const s=D.staff[id];return`<h2>${esc(s.name)}</h2><div class="list"><button class="card pick" data-a="staffedit" data-v="${esc(id)}"><span><b>Editar integrante</b><br><span class="mut">Configuración, horarios de atención y más.</span></span>›</button><button class="card pick" data-a="stafflink" data-v="${esc(id)}"><span><b>Compartir link</b><br><span class="mut">Copiá el link de reserva para compartir.</span></span>›</button><button class="card pick" data-a="novs" data-v="${esc(id)}"><span><b>Novedades</b><br><span class="mut">Bloqueos y horarios especiales.</span></span>›</button>${confirmX==='staffdel'?`<button class="btn d" data-a="staffdel" data-v="${esc(id)}">Sí, desvincular a ${esc(s.name)}</button>`:`<button class="card pick" data-a="askstaffdel" style="color:var(--bad)"><b>Desvincular integrante</b>›</button>`}</div><button class="btn" style="width:100%;margin-top:12px" data-a="close">Cerrar</button>`}
function staffForm(id){const s=id?D.staff[id]:{name:'',roles:['Profesional'],perms:PERMS.slice(0,5),pay:{method:'Comisiones',pct:40,fixed:0},hours:H,color:COLORS[all('staff').length%COLORS.length]};const svcSel=id?all('services').filter(x=>(x.staff||[]).includes(id)).map(x=>x.id):all('services').map(x=>x.id);
return`<form class="fg" data-save="staff"><h2>${id?'Editar integrante':'Nuevo integrante'}</h2><input type="hidden" name="id" value="${esc(id||'')}"><div class="fg2"><label class="f">Nombre<input name="name" required value="${esc(s.name)}"></label><label class="f">WhatsApp<input name="phone" value="${esc(s.phone)}"></label><label class="f">Color en agenda<input type="color" name="color" value="${esc(s.color)}" style="height:44px;width:100%"></label>${all('stores').length?`<label class="f">Sucursal<select name="storeId"><option value="">—</option>${all('stores').map(x=>`<option value="${esc(x.id)}"${s.storeId===x.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:''}</div>
<h2>Roles</h2><div class="fg2">${ROLES.map(r=>`<label class="ck"><input type="checkbox" name="role" value="${r}"${(s.roles||[]).includes(r)?' checked':''}>${r}</label>`).join('')}</div>
<h2>Permisos del profesional</h2><div>${PERMS.map(p=>`<label class="ck"><input type="checkbox" name="perm" value="${esc(p)}"${(s.perms||[]).includes(p)?' checked':''}>${esc(p)}</label>`).join('')}</div>
<h2>Liquidación de sueldo</h2><select name="pay">${['Comisiones','Monto fijo','Monto fijo VS Comisiones','Monto fijo + Comisiones'].map(m=>`<option${s.pay?.method===m?' selected':''}>${m}</option>`).join('')}</select><div class="fg2"><label class="f">Comisión (%)<input name="pct" type="number" min="0" max="100" value="${+s.pay?.pct||0}"></label><label class="f">Monto fijo mensual<input name="fixed" type="number" min="0" value="${+s.pay?.fixed||0}"></label></div>
<h2>Días y horarios de atención</h2><table><tbody>${DN.map((d,i)=>{const h=s.hours?.[i]||{};return`<tr><td><label class="ck"><input type="checkbox" name="on${i}"${h.on?' checked':''}>${d}</label></td><td><input type="time" name="f${i}" value="${esc(String(h.from||'09:00').padStart(5,'0'))}"></td><td><input type="time" name="t${i}" value="${esc(String(h.to||'18:00').padStart(5,'0'))}"></td><td><button type="button" class="btn s" data-a="replicate" data-v="${i}">Replicar</button></td></tr>`}).join('')}</tbody></table>
<h2>Servicios que realiza</h2><div>${all('services').map(x=>`<label class="ck"><input type="checkbox" name="svc" value="${esc(x.id)}"${svcSel.includes(x.id)?' checked':''}>${esc(x.name)}</label>`).join('')}</div>
<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar cambios</button></div></form>`}
function novsView(id){const l=all('novelties').filter(n=>n.staffId===id).sort((a,b)=>a.from.localeCompare(b.from));return`<h2>Novedades de ${esc(D.staff[id]?.name)}</h2><p class="note">Bloqueá vacaciones, francos o un rato del día. Esos horarios no se ofrecen para reservar.</p><div class="list">${l.map(n=>`<div class="card row"><span><b>${esc(n.reason||'Bloqueo')}</b><br><span class="mut">${dd(n.from)}${n.to&&n.to!==n.from?' al '+dd(n.to):''} · ${n.allDay?'Todo el día':esc(n.start)+'–'+esc(n.end)}</span></span><button class="btn s" data-a="novdel" data-v="${esc(n.id)}">Quitar</button></div>`).join('')||'<p class="mut">Sin bloqueos.</p>'}</div><form class="card fg" data-save="novelty" style="margin-top:12px"><input type="hidden" name="staffId" value="${esc(id)}"><div class="fg2"><label class="f">Desde<input type="date" name="from" required value="${today()}"></label><label class="f">Hasta<input type="date" name="to"></label><label class="f">Hora inicio<input type="time" name="start" value="13:00"></label><label class="f">Hora fin<input type="time" name="end" value="14:00"></label></div><label class="ck"><input type="checkbox" name="allDay">Todo el día</label><label class="f">Motivo<input name="reason" placeholder="Vacaciones, capacitación…"></label><button class="btn p">Agregar bloqueo</button></form><button class="btn" style="width:100%;margin-top:10px" data-a="close">Cerrar</button>`}

/* ===== SERVICIOS ===== */
function vServicios(){const q=(V.sq||'').toLowerCase(),l=all('services').filter(s=>s.name.toLowerCase().includes(q)).sort((a,b)=>(a.order??0)-(b.order??0));
return`<div class="top"><h1>Servicios</h1><button class="btn p" data-a="svcedit">${I.plus}Añadir servicio</button></div><div class="search"><input data-in="sq" value="${esc(V.sq||'')}" placeholder="Buscar por nombre del servicio…"></div><div class="list">${l.map(s=>`<div class="card row"><span><b>${esc(s.name)}</b> ${s.online===false?'<span class="chip gray">No visible online</span>':''}<br><span class="mut">${esc(s.type||'Regular')} · ${esc(s.mode||'Presencial')} · ${dl(+s.dur)}${+s.block!==+s.dur?' (bloquea '+dl(+s.block)+')':''}${s.resourceId&&D.resources[s.resourceId]?' · '+esc(D.resources[s.resourceId].name):''}</span></span><span class="row"><b class="num">${money(s.price)}</b><button class="btn s" data-a="svcup" data-v="${esc(s.id)}" aria-label="Subir">↑</button><button class="btn s" data-a="svcedit" data-v="${esc(s.id)}">Editar</button><button class="btn s" data-a="svcdup" data-v="${esc(s.id)}">Duplicar</button></span></div>`).join('')||'<div class="card empty">Sin servicios.</div>'}</div>`}
function svcForm(id){const s=id?D.services[id]:{name:'',price:0,dur:30,block:30,mode:'Presencial',type:'Regular',online:true,staff:all('staff').map(x=>x.id)};
return`<form class="fg" data-save="service"><h2>${id?'Editar servicio':'Nuevo servicio'}</h2><input type="hidden" name="id" value="${esc(id||'')}"><label class="ck"><input type="checkbox" name="online"${s.online!==false?' checked':''}>Reserva online disponible</label><label class="f">Nombre del servicio<input name="name" required value="${esc(s.name)}"></label><div class="fg2"><label class="f">Precio<input name="price" type="number" min="0" value="${+s.price||0}"></label><label class="f">Seña para reservar online<input name="deposit" type="number" min="0" value="${+s.deposit||0}"></label></div>
<div class="fg2"><label class="f">Duración para tus clientes (horas)<input name="dh" type="number" min="0" value="${Math.floor(+s.dur/60)}"></label><label class="f">minutos<input name="dm" type="number" min="0" max="59" step="5" value="${+s.dur%60}"></label><label class="f">Tiempo que bloquea en tu agenda (horas)<input name="bh" type="number" min="0" value="${Math.floor(+s.block/60)}"></label><label class="f">minutos<input name="bm" type="number" min="0" max="59" step="5" value="${+s.block%60}"></label></div><p class="note">El bloqueo puede ser menor que la duración: por ejemplo, durante la exposición de un color podés atender a otra persona.</p>
<div class="fg2"><label class="f">Modalidad<select name="mode">${['Presencial','Online','A domicilio'].map(m=>`<option${s.mode===m?' selected':''}>${m}</option>`).join('')}</select></label><label class="f">Tipo de servicio<select name="type">${['Regular','De fecha variable','Por cupos','Recurrente'].map(m=>`<option${s.type===m?' selected':''}>${m}</option>`).join('')}</select></label>${all('resources').length?`<label class="f">Recurso que usa<select name="resourceId"><option value="">Ninguno</option>${all('resources').map(r=>`<option value="${esc(r.id)}"${s.resourceId===r.id?' selected':''}>${esc(r.name)}</option>`).join('')}</select></label>`:''}</div>
<label class="f">Descripción (la ven tus clientes al reservar)<textarea name="desc">${esc(s.desc)}</textarea></label><label class="f">Aclaraciones (se envían con los recordatorios)<textarea name="notes">${esc(s.notes)}</textarea></label>
<h2>Profesionales</h2><div>${all('staff').map(x=>`<label class="ck"><input type="checkbox" name="staffsel" value="${esc(x.id)}"${(s.staff||[]).includes(x.id)?' checked':''}>${esc(x.name)}</label>`).join('')}</div>
<div class="row">${id?(confirmX==='svcdel'?`<button type="button" class="btn d" data-a="svcdel" data-v="${esc(id)}">Sí, eliminar</button>`:`<button type="button" class="btn" data-a="asksvcdel" style="color:var(--bad)">Eliminar</button>`):'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar cambios</button></div></div></form>`}

/* ===== CLIENTES ===== */
function vClientes(){
  const tabs=`<div class="seg" style="margin-bottom:14px"><button data-a="ctab" data-v="clientes" class="${V.ctab==='clientes'?'on':''}">Clientes</button><button data-a="ctab" data-v="plantillas" class="${V.ctab==='plantillas'?'on':''}">Plantillas</button></div>`;
  if(V.ctab==='plantillas')return`<div class="top"><h1>Clientes</h1><button class="btn p" data-a="tpledit">${I.plus}Nueva plantilla</button></div>${tabs}<p class="note">Variables disponibles: {nombre} {servicio} {fecha} {hora} {negocio}</p><div class="list">${all('templates').map(t=>`<div class="card"><div class="row"><b>${esc(t.name)}</b><button class="btn s" data-a="tpledit" data-v="${esc(t.id)}">Editar</button></div><p class="mut" style="margin:6px 0 0">${esc(t.text)}</p></div>`).join('')}</div>`;
  const q=V.cq.toLowerCase(),m=new Date().getMonth()+1;
  let l=all('clients').map(c=>({c,st:clientStats(c.id)})).filter(({c})=>!q||[clientName(c),c.email,c.phone,c.dni].join(' ').toLowerCase().includes(q));
  if(V.cf==='nofuture')l=l.filter(x=>!x.st.future);
  if(V.cf==='inactive')l=l.filter(x=>x.st.last&&x.st.last.date<addD(today(),-V.cdays)&&!x.st.future);
  if(V.cf==='birthday')l=l.filter(x=>x.c.birth&&+x.c.birth.split('-')[1]===m);
  l.sort((a,b)=>clientName(a.c).localeCompare(clientName(b.c)));
  const pages=Math.max(1,Math.ceil(l.length/20));V.cpage=Math.min(V.cpage,pages-1);const pg=l.slice(V.cpage*20,V.cpage*20+20);
  const days=d=>Math.round((pd(today())-pd(d))/864e5);
  return`<div class="top"><h1>Clientes</h1><button class="btn p" data-a="cedit">${I.plus}Nuevo cliente</button></div>${tabs}<div class="search"><input data-in="cq" value="${esc(V.cq)}" placeholder="Nombre, apellido, email o teléfono…"><select data-ch="cf"><option value="all">Todos</option><option value="nofuture"${V.cf==='nofuture'?' selected':''}>Sin turnos a futuro</option><option value="inactive"${V.cf==='inactive'?' selected':''}>No vienen hace más de ${V.cdays} días</option><option value="birthday"${V.cf==='birthday'?' selected':''}>Cumplen años este mes</option></select>${V.cf==='inactive'?`<select data-ch="cdays">${[30,45,60,90,180].map(n=>`<option value="${n}"${V.cdays===n?' selected':''}>${n} días</option>`).join('')}</select>`:''}</div>
  <div class="list">${pg.map(({c,st})=>`<button class="card pick" data-a="cview" data-v="${esc(c.id)}"><span><b>${esc(clientName(c))}</b><br><span class="mut">${st.last?'Último turno hace '+days(st.last.date)+' días.':'Sin turnos confirmados'} ${st.future?'<span class="chip ok">'+st.future+' a futuro</span>':'Sin turnos a futuro'}</span></span><span class="num"><b>${money(st.total)}</b><br><span class="mut">${st.n} turno${st.n===1?'':'s'}</span></span></button>`).join('')||'<div class="card empty">No hay clientes con ese criterio.</div>'}</div>
  <div class="row" style="margin-top:12px"><button class="btn s" data-a="cpage" data-v="-1"${V.cpage?'':' disabled'}>Anterior</button><span class="mut">pág. ${V.cpage+1}/${pages} (${l.length} resultados)</span><button class="btn s" data-a="cpage" data-v="1"${V.cpage<pages-1?'':' disabled'}>Siguiente</button></div>`}
function clientView(id){const c=D.clients[id];if(!c)return'';const st=clientStats(id),h=all('appts').filter(a=>a.clientId===id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
return`<div class="row"><h2 style="margin:0">${esc(clientName(c))}</h2><button class="btn s" data-a="cedit" data-v="${esc(id)}">Editar</button></div><p class="mut">${[c.phone,c.email,c.address,c.dni?'DNI '+c.dni:'',c.birth?'Nac. '+c.birth.split('-').reverse().join('/'):''].filter(Boolean).map(esc).join(' · ')}</p>${c.notes?`<p class="card">${esc(c.notes)}</p>`:''}
<div class="grid2" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="card stat"><span>Turnos</span><b>${st.n}</b></div><div class="card stat"><span>Gastado</span><b>${money(st.total)}</b></div><div class="card stat"><span>A futuro</span><b>${st.future}</b></div></div>
<div class="row" style="margin:12px 0;justify-content:flex-start"><button class="btn p" data-a="cnew" data-v="${esc(id)}">${I.plus}Agendar turno</button>${c.phone?`<a class="btn g" href="${waUrl(c.phone)}" target="_blank" rel="noopener">${I.wa}WhatsApp</a>`:''}</div>
${c.phone?`<label class="f">Enviar plantilla por WhatsApp<select data-a2="sendtpl" data-v="${esc(id)}"><option value="">Elegí una plantilla…</option>${all('templates').map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label><div id="tplout"></div>`:''}
<h2 style="margin-top:14px">Historial</h2><table class="stack"><thead><tr><th>Fecha</th><th>Servicio</th><th>Estado</th><th class="num">Importe</th></tr></thead><tbody>${h.map(a=>`<tr data-a="open" data-v="${esc(a.id)}" style="cursor:pointer"><td>${dd(a.date)} ${esc(a.time)}</td><td>${esc(a.serviceName)}</td><td>${ST[a.status]?.[0]||''}</td><td class="num">${money(net(a))}</td></tr>`).join('')||'<tr><td colspan="4" class="mut">Sin turnos.</td></tr>'}</tbody></table>
<div class="row" style="margin-top:12px">${confirmX==='cdel'?`<button class="btn d" data-a="cdel" data-v="${esc(id)}">Sí, eliminar cliente</button>`:`<button class="btn" data-a="askcdel" style="color:var(--bad)">Eliminar</button>`}<button class="btn" data-a="close">Cerrar</button></div>`}

/* ===== CAJA ===== */
function cashRows(from,to){const r=[];all('appts').forEach(a=>(a.payments||[]).forEach(p=>{if(p.date>=from&&p.date<=to)r.push({date:p.date,kind:'Ingreso',amount:+p.amount,walletId:p.walletId,method:p.method,concept:'Turno: '+(clientName(D.clients[a.clientId]))+' · '+a.serviceName,auto:true})}));all('cashmov').forEach(m=>{if(m.date>=from&&m.date<=to)r.push(m)});return r.sort((a,b)=>b.date.localeCompare(a.date))}
function vCaja(){const r=cashRows(V.cfrom,V.cto),sum=k=>r.filter(x=>x.kind===k).reduce((s,x)=>s+x.amount,0),inc=sum('Ingreso'),eg=sum('Egreso');
return`<div class="top"><h1>Caja</h1><div class="row"><button class="btn" data-a="walletnew">Nueva caja</button><button class="btn p" data-a="cashnew">${I.plus}Movimiento</button></div></div><div class="search"><label class="f">Desde<input type="date" data-ch="cfrom" value="${V.cfrom}"></label><label class="f">Hasta<input type="date" data-ch="cto" value="${V.cto}"></label></div>
<div class="grid2"><div class="card stat"><span>Ingresos</span><b>${money(inc)}</b></div><div class="card stat"><span>Egresos</span><b>${money(eg)}</b></div><div class="card stat"><span>Saldo del período</span><b>${money(inc-eg)}</b></div></div>
<h2 style="margin-top:18px">Por caja</h2><div class="grid2">${all('wallets').map(w=>{const x=r.filter(m=>m.walletId===w.id);const b=x.reduce((s,m)=>s+(m.kind==='Egreso'?-1:1)*m.amount,0);return`<div class="card stat"><span>${esc(w.name)}</span><b>${money(b)}</b></div>`}).join('')}</div>
<h2 style="margin-top:18px">Por medio de pago</h2><div class="grid2">${METHODS.map(m=>{const b=r.filter(x=>x.method===m).reduce((s,x)=>s+(x.kind==='Egreso'?-1:1)*x.amount,0);return b?`<div class="card stat"><span>${m}</span><b>${money(b)}</b></div>`:''}).join('')||'<p class="mut">Sin movimientos.</p>'}</div>
<h2 style="margin-top:18px">Movimientos</h2><table class="stack"><thead><tr><th>Fecha</th><th>Concepto</th><th>Caja / medio</th><th class="num">Importe</th><th></th></tr></thead><tbody>${r.map(m=>`<tr><td>${m.date.split('-').reverse().join('/')}</td><td>${esc(m.concept)}</td><td>${esc(D.wallets[m.walletId]?.name||'')} · ${esc(m.method||'')}</td><td class="num" style="color:${m.kind==='Egreso'?'var(--bad)':'var(--ok)'}">${m.kind==='Egreso'?'−':'+'} ${money(m.amount)}</td><td>${m.auto?'':`<button class="btn s" data-a="cashdel" data-v="${esc(m.id)}">✕</button>`}</td></tr>`).join('')||'<tr><td colspan="5" class="mut">Sin movimientos en el período.</td></tr>'}</tbody></table>`}

/* ===== STOCK ===== */
function vStock(){const l=all('products').sort((a,b)=>a.name.localeCompare(b.name)),mv=all('stockmov').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);
return`<div class="top"><h1>Stock</h1><div class="row"><button class="btn" data-a="movnew"${l.length?'':' disabled'}>Movimiento</button><button class="btn p" data-a="prodedit">${I.plus}Producto</button></div></div>
<table class="stack"><thead><tr><th>Producto</th><th class="num">Precio</th><th class="num">Costo</th><th class="num">Stock</th><th></th></tr></thead><tbody>${l.map(p=>`<tr><td><b>${esc(p.name)}</b> ${esc(p.sku||'')} ${+p.stock<=+p.min?'<span class="chip bad">Stock bajo</span>':''}</td><td class="num">${money(p.price)}</td><td class="num">${money(p.cost)}</td><td class="num"><b>${+p.stock}</b></td><td><button class="btn s" data-a="prodedit" data-v="${esc(p.id)}">Editar</button></td></tr>`).join('')||'<tr><td colspan="5" class="mut">Cargá tus productos de reventa o de uso interno.</td></tr>'}</tbody></table>
<h2 style="margin-top:18px">Últimos movimientos</h2><table class="stack"><thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th class="num">Cantidad</th></tr></thead><tbody>${mv.map(m=>`<tr><td>${m.date.split('-').reverse().join('/')}</td><td>${esc(D.products[m.productId]?.name||'')}</td><td>${esc(m.kind)} ${esc(m.note||'')}</td><td class="num">${m.kind==='Entrada'?'+':'−'}${+m.qty}</td></tr>`).join('')||'<tr><td colspan="4" class="mut">Sin movimientos.</td></tr>'}</tbody></table>`}

/* ===== INFORMES ===== */
function vInformes(){const l=all('appts').filter(a=>a.date>=V.rfrom&&a.date<=V.rto),act=l.filter(a=>a.status!=='anulado'&&a.status!=='ausente');
const fac=act.reduce((s,a)=>s+net(a),0),cob=l.reduce((s,a)=>s+paid(a),0),aus=l.filter(a=>a.status==='ausente').length,anu=l.filter(a=>a.status==='anulado').length;
const nuevos=all('clients').filter(c=>c.created&&c.created>=V.rfrom&&c.created<=V.rto).length,online=act.filter(a=>a.source==='online').length;
const by=(k)=>{const m={};act.forEach(a=>{const key=k(a);m[key]=m[key]||{n:0,t:0};m[key].n++;m[key].t+=net(a)});return Object.entries(m).sort((a,b)=>b[1].t-a[1].t)};
const svc=by(a=>a.serviceName),mx=Math.max(1,...svc.map(x=>x[1].t));
const days=[];for(let d=V.rfrom;d<=V.rto&&days.length<92;d=addD(d,1))days.push(d);const dv=days.map(d=>act.filter(a=>a.date===d).reduce((s,a)=>s+net(a),0)),dmx=Math.max(1,...dv);
const pre=(l,f,t)=>`<button class="btn s" data-a="rng" data-f="${f}" data-t="${t}">${l}</button>`;const p=pd(today()),m0=ymd(new Date(p.getFullYear(),p.getMonth(),1)),pm0=ymd(new Date(p.getFullYear(),p.getMonth()-1,1)),pm1=ymd(new Date(p.getFullYear(),p.getMonth(),0));
return`<div class="top"><h1>Informes</h1><div class="row">${pre('Hoy',today(),today())}${pre('7 días',addD(today(),-6),today())}${pre('Este mes',m0,today())}${pre('Mes pasado',pm0,pm1)}</div></div><div class="search"><label class="f">Desde<input type="date" data-ch="rfrom" value="${V.rfrom}"></label><label class="f">Hasta<input type="date" data-ch="rto" value="${V.rto}"></label></div>
<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr))"><div class="card stat"><span>Facturación</span><b>${money(fac)}</b></div><div class="card stat"><span>Cobrado</span><b>${money(cob)}</b></div><div class="card stat"><span>Turnos atendidos</span><b>${act.length}</b></div><div class="card stat"><span>Ticket promedio</span><b>${money(act.length?fac/act.length:0)}</b></div><div class="card stat"><span>Ausentismo</span><b>${l.length?Math.round(aus/l.length*100):0}%</b></div><div class="card stat"><span>Anulados</span><b>${anu}</b></div><div class="card stat"><span>Clientes nuevos</span><b>${nuevos}</b></div><div class="card stat"><span>Reservas online</span><b>${online}</b></div></div>
<h2 style="margin-top:18px">Facturación por día</h2><div class="card"><div style="display:flex;align-items:flex-end;gap:2px;height:160px">${dv.map((v,i)=>`<div title="${days[i]}: ${money(v)}" style="flex:1;background:var(--acc);border-radius:3px 3px 0 0;height:${Math.max(1,v/dmx*100)}%;opacity:${v?1:.15}"></div>`).join('')}</div><div class="row mut" style="font-size:13px"><span>${days[0]?.split('-').reverse().join('/')||''}</span><span>Máx. ${money(dmx)}</span><span>${days[days.length-1]?.split('-').reverse().join('/')||''}</span></div></div>
<h2 style="margin-top:18px">Servicios más vendidos</h2><div class="card">${svc.map(([k,v])=>`<div style="margin:6px 0"><div class="row"><span>${esc(k)} <span class="mut">(${v.n})</span></span><b class="num">${money(v.t)}</b></div><div style="height:8px;border-radius:4px;background:var(--line)"><div style="height:100%;width:${v.t/mx*100}%;background:var(--acc);border-radius:4px"></div></div></div>`).join('')||'<p class="mut">Sin datos en el período.</p>'}</div>
<h2 style="margin-top:18px">Liquidación por profesional</h2><table class="stack"><thead><tr><th>Profesional</th><th class="num">Turnos</th><th class="num">Facturado</th><th>Método</th><th class="num">A liquidar</th></tr></thead><tbody>${all('staff').map(s=>{const x=act.filter(a=>a.staffId===s.id),t=x.reduce((q,a)=>q+net(a),0),c=t*(+s.pay?.pct||0)/100,f=+s.pay?.fixed||0,me=s.pay?.method||'Comisiones',liq=me==='Monto fijo'?f:me==='Monto fijo VS Comisiones'?Math.max(f,c):me==='Monto fijo + Comisiones'?f+c:c;return`<tr><td>${esc(s.name)}</td><td class="num">${x.length}</td><td class="num">${money(t)}</td><td>${esc(me)}${me!=='Monto fijo'?' '+(+s.pay?.pct||0)+'%':''}</td><td class="num"><b>${money(liq)}</b></td></tr>`}).join('')}</tbody></table><p class="note">El monto fijo se toma completo para el período elegido; usá rangos mensuales para liquidar.</p>`}

/* ===== FACTURACIÓN ===== */
function vFact(){const l=all('invoices').sort((a,b)=>b.number-a.number);return`<div class="top"><h1>Mi facturación</h1></div><p class="note">Comprobantes internos generados desde la pestaña Factura de cada turno. Para factura electrónica oficial hace falta vincular tu cuenta de ARCA con un sistema que tenga servidor propio.</p><table class="stack"><thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Detalle</th><th class="num">Total</th></tr></thead><tbody>${l.map(i=>`<tr data-a="open" data-v="${esc(i.apptId)}" style="cursor:pointer"><td>${pad(i.number).padStart(6,'0')}</td><td>${esc(i.date)}</td><td>${esc(i.client)}</td><td>${esc(i.item)}</td><td class="num">${money(i.total)}</td></tr>`).join('')||'<tr><td colspan="5" class="mut">Todavía no generaste comprobantes.</td></tr>'}</tbody></table>`}

/* ===== CUPONES, RECURSOS, SUCURSALES ===== */
function vCupones(){return`<div class="top"><h1>Cupones</h1><button class="btn p" data-a="cupedit">${I.plus}Nuevo cupón</button></div><p class="note">Tus clientes ingresan el código al confirmar la reserva, online o en la agenda.</p><div class="list">${all('coupons').map(c=>`<div class="card row"><span><b style="letter-spacing:1px">${esc(c.code)}</b> ${c.active===false?'<span class="chip gray">Inactivo</span>':c.until&&c.until<today()?'<span class="chip bad">Vencido</span>':'<span class="chip ok">Activo</span>'}<br><span class="mut">${c.kind==='pct'?+c.value+'% de descuento':money(c.value)+' de descuento'} · ${+c.uses||0}${c.max?'/'+c.max:''} usos${c.until?' · hasta '+c.until.split('-').reverse().join('/'):''}</span></span><button class="btn s" data-a="cupedit" data-v="${esc(c.id)}">Editar</button></div>`).join('')||'<div class="card empty">Creá cupones para atraer clientes nuevos o premiar a los frecuentes.</div>'}</div>`}
function cupForm(id){const c=id?D.coupons[id]:{code:'',kind:'pct',value:10,active:true,services:[]};return`<form class="fg" data-save="coupon"><h2>${id?'Editar cupón':'Nuevo cupón'}</h2><input type="hidden" name="id" value="${esc(id||'')}"><div class="fg2"><label class="f">Código<input name="code" required value="${esc(c.code)}" style="text-transform:uppercase"></label><label class="f">Tipo<select name="kind"><option value="pct"${c.kind==='pct'?' selected':''}>Porcentaje</option><option value="fixed"${c.kind==='fixed'?' selected':''}>Monto fijo</option></select></label><label class="f">Valor<input name="value" type="number" min="0" value="${+c.value||0}"></label><label class="f">Válido hasta<input name="until" type="date" value="${esc(c.until||'')}"></label><label class="f">Usos máximos (0 = sin límite)<input name="max" type="number" min="0" value="${+c.max||0}"></label></div><label class="ck"><input type="checkbox" name="active"${c.active!==false?' checked':''}>Activo</label><h2>Aplica a (vacío = todos)</h2><div>${all('services').map(s=>`<label class="ck"><input type="checkbox" name="svc" value="${esc(s.id)}"${(c.services||[]).includes(s.id)?' checked':''}>${esc(s.name)}</label>`).join('')}</div><div class="row">${id?`<button type="button" class="btn" data-a="delx" data-c="coupons" data-v="${esc(id)}" style="color:var(--bad)">Eliminar</button>`:'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`}
function vRecursos(){return`<div class="top"><h1>Recursos</h1><button class="btn p" data-a="resedit">${I.plus}Nuevo recurso</button></div><p class="note">Sillones, lavacabezas o boxes que se comparten. Un servicio que usa un recurso no se ofrece si todos están ocupados.</p><div class="list">${all('resources').map(r=>`<div class="card row"><span><b>${esc(r.name)}</b><br><span class="mut">Cantidad: ${+r.qty} · ${all('services').filter(s=>s.resourceId===r.id).map(s=>esc(s.name)).join(', ')||'Ningún servicio'}</span></span><button class="btn s" data-a="resedit" data-v="${esc(r.id)}">Editar</button></div>`).join('')||'<div class="card empty">Sin recursos cargados.</div>'}</div>`}
function resForm(id){const r=id?D.resources[id]:{name:'',qty:1};return`<form class="fg" data-save="resource"><h2>${id?'Editar recurso':'Nuevo recurso'}</h2><input type="hidden" name="id" value="${esc(id||'')}"><div class="fg2"><label class="f">Nombre<input name="name" required value="${esc(r.name)}"></label><label class="f">Cantidad disponible<input name="qty" type="number" min="1" value="${+r.qty||1}"></label></div><h2>Servicios que lo usan</h2><div>${all('services').map(s=>`<label class="ck"><input type="checkbox" name="svc" value="${esc(s.id)}"${id&&s.resourceId===id?' checked':''}>${esc(s.name)}</label>`).join('')}</div><div class="row">${id?`<button type="button" class="btn" data-a="delx" data-c="resources" data-v="${esc(id)}" style="color:var(--bad)">Eliminar</button>`:'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`}
function vSucursales(){return`<div class="top"><h1>Sucursales</h1><button class="btn p" data-a="stoedit">${I.plus}Nueva sucursal</button></div><div class="list">${all('stores').map(s=>`<div class="card row"><span><b>${esc(s.name)}</b><br><span class="mut">${esc(s.address||'')} ${esc(s.phone||'')} · ${all('staff').filter(x=>x.storeId===s.id).length} integrantes</span></span><button class="btn s" data-a="stoedit" data-v="${esc(s.id)}">Editar</button></div>`).join('')||'<div class="card empty">Trabajás en un solo local. Si abrís otro, cargalo acá y asigná el personal desde su ficha.</div>'}</div>`}
function stoForm(id){const s=id?D.stores[id]:{};return`<form class="fg" data-save="store"><h2>${id?'Editar sucursal':'Nueva sucursal'}</h2><input type="hidden" name="id" value="${esc(id||'')}"><label class="f">Nombre<input name="name" required value="${esc(s.name)}"></label><label class="f">Dirección<input name="address" value="${esc(s.address)}"></label><label class="f">Teléfono<input name="phone" value="${esc(s.phone)}"></label><div class="row">${id?`<button type="button" class="btn" data-a="delx" data-c="stores" data-v="${esc(id)}" style="color:var(--bad)">Eliminar</button>`:'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`}

/* ===== CONFIG ===== */
function vConfig(){const c=cfg();return`<div class="top"><h1>Configuración</h1></div><form class="card fg" data-save="config" id="cfgf"><h2>Negocio</h2><div class="fg2"><label class="f">Nombre<input name="name" required value="${esc(c.name)}"></label><label class="f">Frase<input name="slogan" value="${esc(c.slogan)}"></label><label class="f">Dirección<input name="address" value="${esc(c.address)}"></label><label class="f">WhatsApp del negocio<input name="phone" value="${esc(c.phone)}"></label></div>
<h2>Reserva online</h2><label class="ck"><input type="checkbox" name="online"${c.online?' checked':''}>Página de reserva online activa</label><div class="fg2"><label class="f">Intervalo entre horarios (min)<select name="interval">${[5,10,15,20,30,60].map(n=>`<option${+c.interval===n?' selected':''}>${n}</option>`).join('')}</select></label><label class="f">Anticipación mínima (min)<input name="minAdvance" type="number" min="0" value="${+c.minAdvance||0}"></label><label class="f">Reservar hasta (días)<input name="maxDays" type="number" min="1" value="${+c.maxDays||60}"></label><label class="f">Cancelar hasta (horas antes)<input name="cancelHours" type="number" min="0" value="${+c.cancelHours||0}"></label></div><label class="f">Política que ven tus clientes<textarea name="policy">${esc(c.policy)}</textarea></label><button class="btn p">Guardar configuración</button></form>
<div class="card" style="margin-top:14px"><h2>Copia de seguridad</h2><p class="mut">Copiá todos los datos en formato JSON para guardarlos o pasarlos a otro sistema, o pegá una copia para restaurarla.</p><div class="row" style="justify-content:flex-start"><button class="btn" data-a="export">Copiar datos</button><button class="btn" data-a="importopen">Restaurar copia</button></div></div>`}

/* ===== PÁGINA PÚBLICA ===== */
function openNow(){const d=today(),n=new Date(),m=n.getHours()*60+n.getMinutes();return all('staff').some(s=>{const h=s.hours?.[wd(d)];return h?.on&&m>=tm(h.from)&&m<tm(h.to)})}
function vPublic(){const c=cfg();if(!c.online)return`<div class="pub"><div class="hero"><h1>${esc(c.name)}</h1><p>La reserva online está pausada por el momento.</p></div><p class="note">Podés activarla en Configuración.</p></div>`;
const t=V.pubTab,svcs=all('services').filter(s=>s.online!==false).sort((a,b)=>(a.order??0)-(b.order??0));
return`<div class="pub"><div class="hero"><h1>${esc(c.name)}</h1><p style="margin:0;color:#d6d6e4">${esc(c.slogan)}</p><span class="chip ${openNow()?'ok':'gray'}" style="justify-self:start">${openNow()?'Abierto ahora':'Cerrado ahora'}</span><div class="row" style="justify-content:flex-start;margin-top:8px"><button class="btn p" data-a="pubbook">Reservar turno</button><button class="btn" data-a="pubmanage">Gestionar mi turno</button></div></div>
<div class="seg" style="margin-bottom:12px">${[['servicios','Servicios'],['profesionales','Profesionales'],['ubicacion','Ubicación']].map(x=>`<button data-a="pubtab" data-v="${x[0]}" class="${t===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>
${t==='servicios'?`<div class="list">${svcs.map(s=>`<button class="card pick" data-a="pubsvc" data-v="${esc(s.id)}"><span><b>${esc(s.name)}</b>${s.desc?`<br><span class="mut">${esc(s.desc)}</span>`:''}<br><span class="note">Duración: ${dl(+s.dur)}</span></span><b class="num">${money(s.price)}</b></button>`).join('')}</div>`:t==='profesionales'?`<div class="list">${all('staff').filter(s=>(s.perms||[]).includes(PERMS[0])).map(s=>`<div class="card row" style="justify-content:flex-start"><span class="av" style="background:${esc(s.color)}">${esc(s.name[0])}</span><b>${esc(s.name.split(' ')[0]+' '+(s.name.split(' ')[1]||'')[0]+'.')}</b></div>`).join('')}</div>`:`<div class="card"><b>${esc(c.address)}</b><br><a href="https://www.google.com/maps/search/${encodeURIComponent(c.address)}" target="_blank" rel="noopener">Cómo llegar</a><h2 style="margin-top:14px">Horarios</h2>${all('staff').map(s=>hoursSummary(s)).join('')}</div>`}</div>`}
function manageView(code){const l=all('appts').filter(a=>a.token===code&&live1(a)),c=cfg();return`<h2>Tus turnos</h2><div class="list">${l.map(a=>{const ok=(pd(a.date).getTime()+tm(a.time)*6e4-Date.now())/36e5>=(+c.cancelHours||0);return`<div class="card"><b>${esc(a.serviceName)}</b><br>${dd(a.date)} · ${esc(a.time)} hs<div class="row" style="margin-top:8px">${ok?`<button class="btn s" data-a="pubresched" data-v="${esc(a.id)}">Reprogramar</button><button class="btn s d" data-a="pubcancel" data-v="${esc(a.id)}" data-c="${esc(code)}">Cancelar</button>`:`<span class="note">Faltan menos de ${+c.cancelHours} horas: comunicate con el negocio.</span>`}</div></div>`}).join('')||'<p class="mut">No quedan turnos activos.</p>'}</div><button class="btn" style="width:100%;margin-top:12px" data-a="close">Cerrar</button>`}

/* ===== eventos ===== */
const onClick=e=>{
  const t=e.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,v=t.dataset.v;
  if(t.tagName==='A'&&!a)return;
  const W=WZ;
  switch(a){
  case 'menu':$('#side').classList.toggle('open');e.stopPropagation();return;
  case 'today':V.day=today();break;
  case 'wk':V.day=addD(V.day,+v);break;
  case 'day':V.day=v;break;
  case 'view':V.view=v;break;
  case 'link':copy(location.origin+'/');return;
  case 'logout':onLogout();return;
  case 'new':startWiz({preset:{date:V.day}});return;
  case 'gridnew':{if(e.target.closest('.blk'))return;const r=t.getBoundingClientRect(),y=e.clientY-r.top-34,mn=+t.dataset.mn,step=+cfg().interval||15,mm=Math.max(mn,Math.round((mn+y/(56/60))/step)*step);startWiz({preset:{date:V.day,staffId:t.dataset.s,time:ft(mm)}});return}
  case 'open':curAppt=v;openAppt(v);return;
  case 'close':confirmX='';closeModal();return;
  case 'mt':MT=v;confirmX='';refreshModal();return;
  case 'payopen':payOpen=true;refreshModal();return;
  case 'payclose':payOpen=false;refreshModal();return;
  case 'paydel':apptUpdate(x=>{x.payments=x.payments.filter(p=>p.id!==v)},'Pago eliminado');return;
  case 'rate':apptUpdate(x=>{x.rating=+v});return;
  case 'askanular':confirmX='anular';refreshModal();return;
  case 'askborrar':confirmX='borrar';refreshModal();return;
  case 'apdel':del('appts',curAppt);closeModal();toast('Turno borrado');return;
  case 'st':apptUpdate(x=>{x.status=v},{confirmado:'Turno confirmado/reactivado',ausente:'Marcado como no asistió',anulado:'Turno anulado'}[v]);confirmX='';return;
  case 'edit':{const x=D.appts[curAppt];closeModal();startWiz({editId:x.id,clientId:x.clientId,step:'datetime',cur:{serviceId:x.serviceId,staffId:x.staffId,date:x.date,time:x.time},notes:x.notes||''});WZ.step='datetime';renderWiz();return}
  case 'attdel':apptUpdate(x=>{x.attachments.splice(+v,1)});return;
  case 'mkinv':{const x=D.appts[curAppt],n=all('invoices').reduce((m,i)=>Math.max(m,+i.number),0)+1;put('invoices',{number:n,apptId:x.id,date:today().split('-').reverse().join('/'),client:clientName(D.clients[x.clientId]),item:x.serviceName+' ('+dd(x.date)+' '+x.time+')',price:+x.price,discount:+x.discount||0,total:net(x),paid:paid(x)});return}
  case 'copyinv':{const i=D.invoices[v];copy(`${cfg().name}\n${cfg().address}\nComprobante N° ${pad(i.number).padStart(6,'0')} · ${i.date}\nCliente: ${i.client}\n${i.item}: ${money(i.price)}${i.discount?'\nDescuento: −'+money(i.discount):''}\nTotal: ${money(i.total)}\nPagado: ${money(i.paid)}`);return}
  // asistente
  case 'wback':wizBack();return;
  case 'wclose':closeWiz();return;
  case 'wnewc':W.newClient=true;renderWiz();return;
  case 'wcancelc':W.newClient=false;renderWiz();return;
  case 'wclient':W.clientId=v;W.step='service';renderWiz();return;
  case 'wchgc':W.step='client';renderWiz();return;
  case 'wsvc':case 'pubsvc':{if(a==='pubsvc'){startWiz({pub:true})}const Z=WZ,s=D.services[v],l=staffFor(s).filter(x=>!Z.pub||(x.perms||[]).includes(PERMS[0]));const last=Z.items[Z.items.length-1];const pre=Z.preset||{};Z.cur={serviceId:v,date:last?last.date:pre.date||'',time:'',staffId:''};
    if(pre.staffId&&l.some(x=>x.id===pre.staffId)){Z.cur.staffId=pre.staffId;if(pre.time&&freeAt(pre.date,tm(pre.time),s,pre.staffId)){Z.cur.time=pre.time}Z.step='datetime'}else if(l.length===1){Z.cur.staffId=l[0].id;Z.step='datetime'}else Z.step='staff';
    if(last){const ls=D.services[last.serviceId];const t2=ft(tm(last.time)+(+ls.dur));if(Z.cur.staffId&&Z.cur.staffId!=='any'&&freeAt(last.date,tm(t2),s,Z.cur.staffId))Z.cur.time=t2}
    if(!Z.cur.date&&Z.step==='datetime'){Z.cur.date=today()}renderWiz();return}
  case 'wstaff':W.cur.staffId=v;W.step='datetime';if(!W.cur.date)W.cur.date=W.preset?.date||today();renderWiz();return;
  case 'wday':W.cur.date=v;W.cur.time='';renderWiz();return;
  case 'wwk':W.cur.date=addD(W.cur.date||today(),+v);if(W.cur.date<today())W.cur.date=today();W.cur.time='';renderWiz();return;
  case 'wmon':{const p=pd(W.cur.date||today());W.cur.date=ymd(new Date(p.getFullYear(),p.getMonth()+(+v),1));if(W.cur.date<today())W.cur.date=today();W.cur.time='';renderWiz();return}
  case 'wmtoggle':W.month=!W.month;renderWiz();return;
  case 'wfirst':{const s=D.services[W.cur.serviceId];for(let i=0;i<120;i++){const d=addD(today(),i);if(slotsFor(d,s,W.cur.staffId,W.editId,W.pub).length){W.cur.date=d;W.cur.time='';break}}renderWiz();return}
  case 'wtime':W.cur.time=v;W.cur.resolved=t.dataset.w;renderWiz();return;
  case 'wnext':{const it={serviceId:W.cur.serviceId,date:W.cur.date,time:W.cur.time,staffId:W.cur.staffId==='any'?W.cur.resolved:W.cur.staffId};if(W.editId)W.items=[it];else W.items.push(it);W.cur={};W.step='review';renderWiz();return}
  case 'wdelit':W.items.splice(+v,1);if(!W.items.length)W.step='service';renderWiz();return;
  case 'wmore':W.notes=$('#wnotes')?.value||'';W.step='service';renderWiz();return;
  case 'wbook':W.notes=$('#wnotes')?.value||W.notes;wizBook();return;
  // personal
  case 'staffmenu':confirmX='';modal(()=>staffMenu(v));return;
  case 'staffedit':modal(()=>staffForm(v),true);return;
  case 'stafflink':copy(location.origin+'/');return;
  case 'novs':modal(()=>novsView(v));return;
  case 'novdel':del('novelties',v);refreshModal();return;
  case 'askstaffdel':confirmX='staffdel';refreshModal();return;
  case 'staffdel':del('staff',v);closeModal();return;
  case 'replicate':{const f=t.closest('form'),i=v;for(let j=0;j<7;j++){f['on'+j].checked=f['on'+i].checked;f['f'+j].value=f['f'+i].value;f['t'+j].value=f['t'+i].value}toast('Horario replicado a todos los días');return}
  // servicios
  case 'svcedit':confirmX='';modal(()=>svcForm(v),true);return;
  case 'asksvcdel':confirmX='svcdel';refreshModal();return;
  case 'svcdel':del('services',v);closeModal();return;
  case 'svcdup':{const s=clone(D.services[v]);delete s.id;s.name+=' (copia)';s.order=all('services').length;put('services',s);return}
  case 'svcup':{const l=all('services').sort((a,b)=>(a.order??0)-(b.order??0)),i=l.findIndex(s=>s.id===v);if(i>0){l.forEach((s,j)=>{const o=j===i?i-1:j===i-1?i:j;if(s.order!==o){const c=clone(s);c.order=o;put('services',c)}})}return}
  // clientes
  case 'ctab':V.ctab=v;break;
  case 'cpage':V.cpage+=+v;break;
  case 'cview':confirmX='';modal(()=>clientView(v),true);return;
  case 'cedit':modal(()=>clientForm(v?D.clients[v]:{},'client'));return;
  case 'cnew':closeModal();startWiz({clientId:v,preset:{date:today()}});return;
  case 'askcdel':confirmX='cdel';refreshModal();return;
  case 'cdel':del('clients',v);closeModal();return;
  case 'tpledit':{const x=v?D.templates[v]:{};modal(()=>`<form class="fg" data-save="template"><h2>${v?'Editar':'Nueva'} plantilla</h2><input type="hidden" name="id" value="${esc(v||'')}"><label class="f">Nombre<input name="name" required value="${esc(x.name)}"></label><label class="f">Mensaje<textarea name="text" required style="min-height:130px">${esc(x.text)}</textarea></label><p class="note">Variables: {nombre} {servicio} {fecha} {hora} {negocio}</p><div class="row">${v?`<button type="button" class="btn" data-a="delx" data-c="templates" data-v="${esc(v)}" style="color:var(--bad)">Eliminar</button>`:'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`);return}
  // caja / stock
  case 'walletnew':modal(()=>`<form class="fg" data-save="wallet"><h2>Nueva caja</h2><label class="f">Nombre<input name="name" required placeholder="Caja chica, Banco…"></label><div class="row"><span></span><div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Crear</button></div></div></form>`);return;
  case 'cashnew':modal(()=>`<form class="fg" data-save="cashmov"><h2>Nuevo movimiento</h2><div class="fg2"><label class="f">Tipo<select name="kind"><option>Ingreso</option><option>Egreso</option></select></label><label class="f">Monto<input name="amount" type="number" min="1" required></label><label class="f">Caja<select name="walletId">${all('wallets').map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label><label class="f">Medio<select name="method">${METHODS.map(m=>`<option>${m}</option>`).join('')}</select></label><label class="f">Fecha<input type="date" name="date" value="${today()}"></label></div><label class="f">Concepto<input name="concept" required placeholder="Compra de insumos, alquiler, propina…"></label><div class="row"><span></span><div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`);return;
  case 'cashdel':del('cashmov',v);return;
  case 'prodedit':{const p=v?D.products[v]:{};modal(()=>`<form class="fg" data-save="product"><h2>${v?'Editar':'Nuevo'} producto</h2><input type="hidden" name="id" value="${esc(v||'')}"><div class="fg2"><label class="f">Nombre<input name="name" required value="${esc(p.name)}"></label><label class="f">Código<input name="sku" value="${esc(p.sku)}"></label><label class="f">Precio de venta<input name="price" type="number" min="0" value="${+p.price||0}"></label><label class="f">Costo<input name="cost" type="number" min="0" value="${+p.cost||0}"></label><label class="f">Stock mínimo<input name="min" type="number" min="0" value="${+p.min||0}"></label>${v?'':'<label class="f">Stock inicial<input name="stock" type="number" min="0" value="0"></label>'}</div><div class="row">${v?`<button type="button" class="btn" data-a="delx" data-c="products" data-v="${esc(v)}" style="color:var(--bad)">Eliminar</button>`:'<span></span>'}<div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Guardar</button></div></div></form>`);return}
  case 'movnew':modal(()=>`<form class="fg" data-save="stockmov"><h2>Movimiento de stock</h2><div class="fg2"><label class="f">Producto<select name="productId">${all('products').map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (${+p.stock})</option>`).join('')}</select></label><label class="f">Tipo<select name="kind"><option>Entrada</option><option>Salida</option><option>Venta</option></select></label><label class="f">Cantidad<input name="qty" type="number" min="1" value="1" required></label><label class="f">Caja (solo ventas)<select name="walletId">${all('wallets').map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label><label class="f">Medio (solo ventas)<select name="method">${METHODS.map(m=>`<option>${m}</option>`).join('')}</select></label></div><label class="f">Nota<input name="note"></label><div class="row"><span></span><div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn p">Registrar</button></div></div></form>`);return;
  case 'rng':V.rfrom=t.dataset.f;V.rto=t.dataset.t;break;
  case 'cupedit':modal(()=>cupForm(v));return;
  case 'resedit':modal(()=>resForm(v));return;
  case 'stoedit':modal(()=>stoForm(v));return;
  case 'delx':del(t.dataset.c,v);closeModal();return;
  case 'export':copy(JSON.stringify(D));return;
  case 'importopen':modal(()=>`<h2>Restaurar copia</h2><p class="mut">Pegá el texto copiado con “Copiar datos”. Se agregan o reemplazan los registros con el mismo identificador.</p><textarea id="impt" style="min-height:160px"></textarea><div class="row" style="margin-top:10px"><button class="btn" data-a="close">Cancelar</button><button class="btn p" data-a="import">Restaurar</button></div>`);return;
  case 'import':{try{const o=JSON.parse($('#impt').value);let n=0;COLS.forEach(c=>Object.values(o[c]||{}).forEach(x=>{if(x&&x.id){put(c,x);n++}}));closeModal();toast(n+' registros restaurados')}catch(err){toast('El texto no es una copia válida')}return}
  // pública
  case 'pubtab':V.pubTab=v;break;
  case 'pubbook':startWiz({pub:true});return;
  case 'pubmanage':modal(()=>`<form class="fg" data-save="manage"><h2>Gestionar mi turno</h2><label class="f">Código de reserva<input name="code" required placeholder="Ej: K3X9QA" style="text-transform:uppercase"></label><div class="row"><button type="button" class="btn" data-a="close">Cerrar</button><button class="btn p">Buscar</button></div></form>`);return;
  case 'pubcancel':{const x=clone(D.appts[v]);x.status='anulado';(x.history=x.history||[]).push({t:nowStamp(),text:'Cancelado por el cliente desde la página de reservas'});put('appts',x);toast('Turno cancelado');modal(()=>manageView(t.dataset.c));return}
  case 'pubresched':{const x=D.appts[v];closeModal();startWiz({pub:true,editId:x.id,clientId:x.clientId,cur:{serviceId:x.serviceId,staffId:x.staffId,date:x.date,time:''}});WZ.step='datetime';renderWiz();return}
  default:return}
  render()};document.addEventListener('click',onClick);
const onChange=e=>{const t=e.target;if(t.dataset.ch){const k=t.dataset.ch;V[k]=k==='cdays'?+t.value:t.value;if(k==='cf')V.cpage=0;render()}
  if(t.dataset.a2==='sendtpl'&&t.value){const c=D.clients[t.dataset.v],tp=D.templates[t.value],nx=all('appts').filter(a=>a.clientId===c.id&&live1(a)&&a.date>=today()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]||lastVisit(c.id)||{clientId:c.id};const msg=fillTpl(tp.text,nx);$('#tplout').innerHTML=`<p class="card" style="margin:8px 0">${esc(msg)}</p><a class="btn g" href="${waUrl(c.phone,msg)}" target="_blank" rel="noopener">${I.wa}Enviar por WhatsApp</a>`}};document.addEventListener('change',onChange);
const onInput=e=>{const t=e.target;if(t.dataset.in){V[t.dataset.in]=t.value;V.cpage=0;const p=t.selectionStart;render();const n=document.querySelector(`[data-in="${t.dataset.in}"]`);if(n){n.focus();n.setSelectionRange(p,p)}}};document.addEventListener('input',onInput);
const onSubmit=e=>{const fm=e.target;if(fm.dataset.save&&!fm.closest('#ov')&&!fm.closest('#wiz')){e.preventDefault();SAVERS[fm.dataset.save](fm)}};document.addEventListener('submit',onSubmit);
const onKey=e=>{if(e.key==='Escape'){if($('#ov'))closeModal();else if(WZ)wizBack()}};document.addEventListener('keydown',onKey);
const onHash=()=>{$('#side').classList.remove('open');window.scrollTo(0,0);render()};window.addEventListener('hashchange',onHash);
const onOutside=e=>{if($('#side')?.classList.contains('open')&&!e.target.closest('#side'))$('#side').classList.remove('open')};document.addEventListener('click',onOutside);

/* ===== arranque ===== */
root.innerHTML='<div class="app"><nav class="side" id="side" aria-label="Navegación principal"></nav><main id="main"><p>Cargando…</p></main></div><nav class="tabbar" id="tabbar"></nav>';
render();
const channel=sb.channel('admin-sync');
COLS.forEach(c=>channel.on('postgres_changes',{event:'*',schema:'public',table:c},p=>{if(p.eventType==='DELETE'){delete D[c][p.old.id]}else{D[c][p.new.id]=Object.assign(clone(p.new.data||{}),{id:p.new.id})}schedule()}));
channel.subscribe(st=>{if(st==='SUBSCRIBED'){live=true;schedule()}});
(async()=>{const res=await Promise.all(COLS.map(c=>sb.from(c).select('id,data')));res.forEach((r,i)=>{if(r.error){toast('Error al cargar '+COLS[i]+': '+r.error.message);return}const o={};r.data.forEach(x=>o[x.id]=Object.assign(clone(x.data||{}),{id:x.id}));D[COLS[i]]=o});render()})();
return()=>{sb.removeChannel(channel);document.removeEventListener('click',onClick);document.removeEventListener('click',onOutside);document.removeEventListener('change',onChange);document.removeEventListener('input',onInput);document.removeEventListener('submit',onSubmit);document.removeEventListener('keydown',onKey);window.removeEventListener('hashchange',onHash);$('#ov')?.remove();$('#wiz')?.remove()};

}
