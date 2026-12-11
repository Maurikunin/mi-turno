'use client';
import { useEffect, useMemo, useState } from 'react';
import { addD, wd, pd, tm, localNow } from '@/lib/availability';

const DN = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MN = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const money = (n) => '$ ' + Math.round(n || 0).toLocaleString('es-AR');
const dl = (m) => (m >= 60 ? Math.floor(m / 60) + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : '') + ' hs' : m + ' min');
const dd = (s) => { const d = pd(s); return DN[wd(s)].toLowerCase() + ' ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); };
const today = () => localNow().date;
const monday = (s) => addD(s, -wd(s));

async function api(path, body) {
  const r = await fetch('/api/public/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Ocurrió un error');
  return j;
}

export default function Reservas() {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('servicios');
  const [step, setStep] = useState(null); // null | staff | datetime | review | done | manage
  const [items, setItems] = useState([]);
  const [cur, setCur] = useState({});
  const [week, setWeek] = useState(monday(today()));
  const [avail, setAvail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ first: '', last: '', email: '', phone: '', notes: '', code: '' });
  const [coupon, setCoupon] = useState(null);
  const [result, setResult] = useState(null);
  const [mg, setMg] = useState({ code: '', appts: null, resched: null });

  useEffect(() => { api('info').then(setInfo).catch((e) => setErr(e.message)); }, []);

  const svcMap = useMemo(() => Object.fromEntries((info?.services || []).map((s) => [s.id, s])), [info]);
  const staffMap = useMemo(() => Object.fromEntries((info?.staff || []).map((s) => [s.id, s])), [info]);
  const staffFor = (svc) => (info?.staff || []).filter((s) => !svc?.staff?.length || svc.staff.includes(s.id));

  // Disponibilidad de la semana visible
  useEffect(() => {
    if (step !== 'datetime' || !cur.serviceId) return;
    let off = false; setAvail(null); setErr('');
    const q = new URLSearchParams({ service: cur.serviceId, staff: cur.staffId || 'any', from: week, days: '7' });
    if (mg.resched) { q.set('ignore', mg.resched.id); q.set('code', mg.code); }
    api('availability?' + q).then((j) => { if (!off) setAvail(j.days); }).catch((e) => !off && setErr(e.message));
    return () => { off = true; };
  }, [step, cur.serviceId, cur.staffId, week, mg.resched, mg.code]);

  const pickService = (id) => {
    const s = svcMap[id], l = staffFor(s), last = items[items.length - 1];
    setErr('');
    const c = { serviceId: id, staffId: l.length === 1 ? l[0].id : '', date: last?.date || '', time: '' };
    setCur(c);
    if (last) setWeek(monday(last.date));
    setStep(l.length > 1 ? 'staff' : 'datetime');
  };
  const firstAvailable = async () => {
    setBusy(true); setErr('');
    try {
      const q = new URLSearchParams({ service: cur.serviceId, staff: cur.staffId || 'any', from: today(), days: '42' });
      if (mg.resched) { q.set('ignore', mg.resched.id); q.set('code', mg.code); }
      const j = await api('availability?' + q);
      const d = Object.keys(j.days).find((k) => j.days[k].length);
      if (d) { setWeek(monday(d)); setCur((c) => ({ ...c, date: d, time: '' })); } else setErr('No hay horarios disponibles en las próximas semanas.');
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const confirmTime = async () => {
    if (mg.resched) {
      setBusy(true); setErr('');
      try {
        await api('manage', { code: mg.code, action: 'reschedule', id: mg.resched.id, date: cur.date, time: cur.time });
        const j = await api('manage', { code: mg.code, action: 'list' });
        setMg({ ...mg, appts: j.appts, resched: null }); setStep('manage');
      } catch (e) { setErr(e.message); }
      setBusy(false); return;
    }
    setItems([...items, { serviceId: cur.serviceId, staffId: cur.who || cur.staffId, date: cur.date, time: cur.time }]);
    setCur({}); setStep('review');
  };
  const applyCoupon = async () => {
    setErr('');
    try { setCoupon(await api('coupon', { code: form.code, services: items.map((i) => i.serviceId) })); }
    catch (e) { setCoupon(null); setErr(e.message); }
  };
  const discount = () => {
    if (!coupon) return 0;
    let left = coupon.kind === 'pct' ? Infinity : coupon.value;
    return items.reduce((s, i) => {
      const p = svcMap[i.serviceId]?.price || 0;
      if (coupon.services?.length && !coupon.services.includes(i.serviceId)) return s;
      if (coupon.kind === 'pct') return s + Math.round(p * coupon.value / 100);
      const d = Math.min(left, p); left -= d; return s + d;
    }, 0);
  };
  const total = items.reduce((s, i) => s + (svcMap[i.serviceId]?.price || 0), 0);
  const book = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const j = await api('book', { items, client: { first: form.first, last: form.last, email: form.email, phone: form.phone }, notes: form.notes, coupon: coupon?.code || '' });
      setResult(j); setStep('done'); setItems([]); setCoupon(null);
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };
  const findCode = async (e) => {
    e?.preventDefault(); setBusy(true); setErr('');
    try { const j = await api('manage', { code: mg.code, action: 'list' }); setMg({ ...mg, appts: j.appts }); }
    catch (e2) { setErr(e2.message); setMg({ ...mg, appts: null }); }
    setBusy(false);
  };
  const cancel = async (id) => {
    if (mg.confirm !== id) { setMg({ ...mg, confirm: id }); return; }
    setBusy(true); setErr('');
    try { await api('manage', { code: mg.code, action: 'cancel', id }); await findCode(); }
    catch (e) { setErr(e.message); setMg({ ...mg, appts: null }); }
    setBusy(false);
  };
  const back = () => {
    setErr('');
    if (step === 'datetime' && mg.resched) { setMg({ ...mg, resched: null }); setStep('manage'); return; }
    if (step === 'datetime' && staffFor(svcMap[cur.serviceId]).length > 1) { setStep('staff'); return; }
    if ((step === 'staff' || step === 'datetime') && items.length) { setStep('review'); return; }
    setStep(null);
  };

  if (!info) return <div className="pubwrap pub">{err ? <p className="err">{err}</p> : <p className="mut">Cargando…</p>}</div>;
  const b = info.business;

  if (!step) {
    const open = (() => { const n = localNow(), w = wd(n.date); return info.staff.some((s) => { const h = s.hours?.[w]; return h?.on && n.minutes >= tm(h.from) && n.minutes < tm(h.to); }); })();
    return (
      <div className="pubwrap pub">
        <div className="hero">
          <h1>{b.name}</h1>
          {b.slogan && <p style={{ margin: 0, color: '#d6d6e4' }}>{b.slogan}</p>}
          <span className={'chip ' + (open ? 'ok' : 'gray')} style={{ justifySelf: 'start' }}>{open ? 'Abierto ahora' : 'Cerrado ahora'}</span>
          <div className="row" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
            {b.online && <button className="btn p" onClick={() => setTab('servicios')}>Reservar turno</button>}
            <button className="btn" onClick={() => { setErr(''); setStep('manage'); }}>Gestionar mi turno</button>
          </div>
        </div>
        {!b.online && <p className="err">La reserva online está pausada por el momento.</p>}
        <div className="seg" style={{ marginBottom: 12 }}>
          {[['servicios', 'Servicios'], ['profesionales', 'Profesionales'], ['ubicacion', 'Ubicación']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>))}
        </div>
        {tab === 'servicios' && <div className="list">{info.services.map((s) => (
          <button key={s.id} className="card pick" disabled={!b.online} onClick={() => pickService(s.id)}>
            <span><b>{s.name}</b>{s.desc && <><br /><span className="mut">{s.desc}</span></>}<br /><span className="note">Duración: {dl(s.dur)}</span></span>
            <b className="num">{money(s.price)}</b>
          </button>))}</div>}
        {tab === 'profesionales' && <div className="list">{info.staff.map((s) => (
          <div key={s.id} className="card row" style={{ justifyContent: 'flex-start' }}><span className="av" style={{ background: s.color }}>{s.name[0]}</span><b>{s.name}</b></div>))}</div>}
        {tab === 'ubicacion' && <div className="card"><b>{b.address}</b><br />
          <a href={'https://www.google.com/maps/search/' + encodeURIComponent(b.address)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
          {b.phone && <p><a href={'https://wa.me/' + b.phone.replace(/\D/g, '')} target="_blank" rel="noopener noreferrer">WhatsApp: {b.phone}</a></p>}</div>}
      </div>
    );
  }

  const titles = { staff: 'Elegir profesional', datetime: mg.resched ? 'Elegir nuevo horario' : 'Elegir fecha y hora', review: 'Tus datos', done: '¡Turno reservado!', manage: 'Gestionar mi turno' };
  const svc = svcMap[cur.serviceId];
  const slots = avail && cur.date ? avail[cur.date] || [] : [];
  const group = (label, list) => list.length ? <><h2>{label}</h2><div className="slots">{list.map((x) => (
    <button key={x.time} className={cur.time === x.time ? 'on' : ''} onClick={() => setCur({ ...cur, time: x.time, who: x.who })}>{x.time}</button>))}</div></> : null;

  return (
    <div className="wiz">
      <div className="wh"><button onClick={back} aria-label="Volver">←</button><h2>{titles[step]}</h2><button onClick={() => { setStep(null); setErr(''); setMg({ code: mg.code, appts: null, resched: null }); }} aria-label="Cerrar">✕</button></div>
      <div className="wb">
        {err && <p className="err">{err}</p>}

        {step === 'staff' && <div className="list">
          {staffFor(svc).length > 1 && <button className="card pick" onClick={() => { setCur({ ...cur, staffId: 'any' }); setStep('datetime'); }}><b>Cualquier profesional</b><span>›</span></button>}
          {staffFor(svc).map((s) => <button key={s.id} className="card pick" onClick={() => { setCur({ ...cur, staffId: s.id }); setStep('datetime'); }}>
            <span className="row" style={{ justifyContent: 'flex-start' }}><span className="av" style={{ background: s.color }}>{s.name[0]}</span><b>{s.name}</b></span><span>›</span></button>)}
        </div>}

        {step === 'datetime' && <>
          <div className="row" style={{ marginBottom: 10 }}><b>{MN[pd(week).getMonth()]} · {svc?.name}</b><button className="btn s" onClick={firstAvailable} disabled={busy}>1er día con disponibilidad</button></div>
          <div className="wk2">
            <button className="arr" aria-label="Semana anterior" disabled={week <= monday(today())} onClick={() => setWeek(addD(week, -7))}>‹</button>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addD(week, i), has = avail?.[d]?.length; return (
              <button key={d} className={d === cur.date ? 'on' : has ? 'av1' : ''} onClick={() => setCur({ ...cur, date: d, time: '' })}><small>{DN[i]}</small><br /><b>{pd(d).getDate()}</b></button>); })}
            <button className="arr" aria-label="Semana siguiente" onClick={() => setWeek(addD(week, 7))}>›</button>
          </div>
          <div style={{ marginTop: 16 }}>
            {!avail ? <p className="mut">Buscando horarios…</p>
              : !cur.date ? <div className="empty"><b>Primero elegí un día</b><br />Los días en verde tienen horarios libres.</div>
              : slots.length ? <>{group('Por la mañana', slots.filter((x) => tm(x.time) < 720))}{group('Por la tarde', slots.filter((x) => tm(x.time) >= 720))}</>
              : <p className="empty">No hay horarios disponibles este día.</p>}
          </div>
        </>}

        {step === 'review' && <form id="bookf" onSubmit={book} className="fg">
          <div className="row"><h2 style={{ margin: 0 }}>Turno a reservar</h2><b style={{ color: 'var(--acc)', fontSize: 20 }}>{money(total - discount())}</b></div>
          <div className="list">{items.map((it, i) => { const s = svcMap[it.serviceId]; return (
            <div key={i} className="card">
              <div className="row"><b>{staffMap[it.staffId]?.name}</b><b className="num">{dd(it.date)} · {it.time}</b></div>
              <div className="row"><span>{s?.name} <span className="mut">({dl(s?.dur)})</span></span><b className="num">{money(s?.price)}</b></div>
              <div className="row"><span className="mut">{b.address}</span><button type="button" className="btn s" onClick={() => { const n = items.filter((_, j) => j !== i); setItems(n); setCoupon(null); if (!n.length) setStep(null); }}>Quitar</button></div>
            </div>); })}</div>
          <button type="button" className="btn" onClick={() => setStep(null)}>+ Añadir otro servicio</button>
          <div className="card row"><input placeholder="Código de descuento" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} style={{ flex: 1 }} /><button type="button" className="btn" onClick={applyCoupon}>Aplicar</button>
            {coupon && <span className="chip ok">Cupón {coupon.code}: − {money(discount())}</span>}</div>
          <h2>Tus datos</h2>
          <div className="fg2">
            <label className="f">Nombre<input required value={form.first} onChange={(e) => setForm({ ...form, first: e.target.value })} autoComplete="given-name" /></label>
            <label className="f">Apellido<input value={form.last} onChange={(e) => setForm({ ...form, last: e.target.value })} autoComplete="family-name" /></label>
            <label className="f">WhatsApp<input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="221 555 0000" autoComplete="tel" /></label>
            <label className="f">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
          </div>
          <label className="f">Aclaraciones (opcional)<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          {b.policy && <p className="note">{b.policy}</p>}
        </form>}

        {step === 'done' && result && <div className="card" style={{ textAlign: 'center' }}>
          <h1>¡Listo, {form.first}!</h1><p>Tu turno quedó reservado en <b>{b.name}</b>.</p>
          <div className="list" style={{ textAlign: 'left' }}>{result.appts.map((a, i) => <div key={i} className="card"><b>{a.service}</b><br />{dd(a.date)} · {a.time} hs · {staffMap[a.staffId]?.name}</div>)}</div>
          <p>Código para gestionar tu turno: <b style={{ fontSize: 22, letterSpacing: 2 }}>{result.token}</b></p>
          <p className="note">Guardalo: con este código podés cancelar o reprogramar desde esta página.</p>
          <button className="btn p" onClick={() => { setStep(null); setResult(null); }}>Volver</button>
        </div>}

        {step === 'manage' && <>
          <form onSubmit={findCode} className="row" style={{ marginBottom: 12 }}>
            <input value={mg.code} onChange={(e) => setMg({ ...mg, code: e.target.value.toUpperCase() })} placeholder="Código de reserva" style={{ flex: 1, textTransform: 'uppercase' }} required />
            <button className="btn p" disabled={busy}>Buscar</button>
          </form>
          {mg.appts && <div className="list">{mg.appts.map((a) => <div key={a.id} className="card">
            <b>{a.service}</b><br />{dd(a.date)} · {a.time} hs · {staffMap[a.staffId]?.name}
            <div className="row" style={{ marginTop: 8, justifyContent: 'flex-start' }}>
              {a.canChange ? <>
                <button className="btn s" onClick={() => { setMg({ ...mg, resched: a }); setCur({ serviceId: a.serviceId, staffId: a.staffId, date: a.date, time: '' }); setWeek(monday(a.date)); setStep('datetime'); }}>Reprogramar</button>
                <button className="btn s d" disabled={busy} onClick={() => cancel(a.id)}>{mg.confirm === a.id ? 'Sí, cancelar turno' : 'Cancelar'}</button>
              </> : <span className="note">Faltan menos de {info.business.cancelHours} horas: comunicate con el negocio.</span>}
            </div></div>)}
            {!mg.appts.length && <p className="mut">No quedan turnos activos.</p>}</div>}
        </>}
      </div>
      {step === 'datetime' && <div className="wf"><div><b>{svc?.name}</b><small>{money(svc?.price)}</small></div>
        <button className="btn p" disabled={!cur.time || busy} onClick={confirmTime}>{mg.resched ? 'Confirmar nuevo horario' : 'Continuar'}</button></div>}
      {step === 'review' && <div className="wf"><div><b>{items.length} servicio{items.length > 1 ? 's' : ''}</b><small>Total {money(total - discount())}</small></div>
        <button className="btn p" form="bookf" disabled={busy || !items.length}>{busy ? 'Reservando…' : 'Reservar turno'}</button></div>}
    </div>
  );
}
