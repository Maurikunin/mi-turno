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
const DAYCLS = { ok: 'av1', full: 'dfull', off: 'doff' };
const waLink = (phone, text) => 'https://wa.me/' + String(phone || '').replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : '');

async function api(path, body) {
  const r = await fetch('/api/public/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Ocurrió un error');
  return j;
}

export default function Reservas() {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('servicios');
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState('');
  const [step, setStep] = useState(null); // staff | datetime | review | done | manage
  const [items, setItems] = useState([]);
  const [cur, setCur] = useState({});
  const [week, setWeek] = useState(monday(today()));
  const [avail, setAvail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ first: '', last: '', email: '', phone: '', notes: '', code: '', address: '', terms: false });
  const [coupon, setCoupon] = useState(null);
  const [result, setResult] = useState(null);
  const [mg, setMg] = useState({ code: '', appts: null, resched: null, confirm: '' });

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem('reserva-datos') || 'null'); if (saved) setForm((f) => ({ ...f, ...saved })); } catch {}
    api('info').then((j) => {
      setInfo(j);
      const p = new URLSearchParams(location.search);
      if (p.get('gestionar')) { setMg((m) => ({ ...m, code: p.get('gestionar').toUpperCase() })); setStep('manage'); }
      const s = p.get('servicio');
      if (s && j.services.some((x) => x.id === s)) pick(j, s, p.get('profesional'));
    }).catch((e) => setErr(e.message));
  }, []); // eslint-disable-line

  const svcMap = useMemo(() => Object.fromEntries((info?.services || []).map((s) => [s.id, s])), [info]);
  const staffMap = useMemo(() => Object.fromEntries((info?.staff || []).map((s) => [s.id, s])), [info]);
  const staffFor = (svc, inf = info) => (inf?.staff || []).filter((s) => !svc?.staff?.length || svc.staff.includes(s.id));
  const priceOf = (svcId, staffId) => staffMap[staffId]?.prices?.[svcId] ?? svcMap[svcId]?.price ?? 0;
  const b = info?.business || {};

  useEffect(() => {
    if (step !== 'datetime' || !cur.serviceId) return;
    let off = false; setAvail(null);
    const qs = new URLSearchParams({ service: cur.serviceId, staff: cur.staffId || 'any', from: week, days: '7' });
    if (mg.resched) { qs.set('ignore', mg.resched.id); qs.set('code', mg.code); }
    api('availability?' + qs).then((j) => { if (!off) setAvail(j.days); }).catch((e) => !off && setErr(e.message));
    return () => { off = true; };
  }, [step, cur.serviceId, cur.staffId, week, mg.resched]); // eslint-disable-line

  function pick(inf, id, prof) {
    const s = inf.services.find((x) => x.id === id), l = staffFor(s, inf), last = items[items.length - 1];
    setErr('');
    const staffId = prof && l.some((x) => x.id === prof) ? prof : l.length === 1 ? l[0].id : '';
    setCur({ serviceId: id, staffId, date: last?.date || '', time: '' });
    if (last) setWeek(monday(last.date));
    setStep(!staffId && l.length > 1 ? 'staff' : 'datetime');
    window.scrollTo(0, 0);
  }
  const firstAvailable = async () => {
    setBusy(true); setErr('');
    try {
      const qs = new URLSearchParams({ service: cur.serviceId, staff: cur.staffId || 'any', from: today(), days: '42' });
      if (mg.resched) { qs.set('ignore', mg.resched.id); qs.set('code', mg.code); }
      const j = await api('availability?' + qs);
      const d = Object.keys(j.days).find((k) => j.days[k].slots.length);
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
        setMg({ ...mg, appts: j.appts, resched: null }); setStep('manage'); setMsg('Turno reprogramado.');
      } catch (e) { setErr(e.message); }
      setBusy(false); return;
    }
    setItems([...items, { serviceId: cur.serviceId, staffId: cur.who || cur.staffId, date: cur.date, time: cur.time }]);
    setCur({}); setStep('review'); window.scrollTo(0, 0);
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
      const p = priceOf(i.serviceId, i.staffId);
      if (coupon.services?.length && !coupon.services.includes(i.serviceId)) return s;
      if (coupon.kind === 'pct') return s + Math.round(p * coupon.value / 100);
      const d = Math.min(left, p); left -= d; return s + d;
    }, 0);
  };
  const total = items.reduce((s, i) => s + (svcMap[i.serviceId]?.priceTBD ? 0 : priceOf(i.serviceId, i.staffId)), 0);
  const needsAddress = items.some((i) => svcMap[i.serviceId]?.mode === 'A domicilio');
  const book = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const j = await api('book', { items, address: form.address, acceptTerms: form.terms, notes: form.notes, coupon: coupon?.code || '',
        client: { first: form.first, last: form.last, email: form.email, phone: form.phone } });
      try { localStorage.setItem('reserva-datos', JSON.stringify({ first: form.first, last: form.last, phone: form.phone, email: form.email })); } catch {}
      setResult(j); setStep('done'); setItems([]); setCoupon(null); window.scrollTo(0, 0);
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };
  const findMine = async (e) => {
    e?.preventDefault(); setBusy(true); setErr('');
    try { const j = await api('manage', { code: mg.code, action: 'list' }); setMg((m) => ({ ...m, appts: j.appts, confirm: '' })); }
    catch (e2) { setErr(e2.message); setMg((m) => ({ ...m, appts: null })); }
    setBusy(false);
  };
  const cancel = async (id) => {
    if (mg.confirm !== id) { setMg({ ...mg, confirm: id }); return; }
    setBusy(true); setErr('');
    try { await api('manage', { code: mg.code, action: 'cancel', id }); setMsg('Turno anulado.'); await findMine(); }
    catch (e) { setErr(e.message); }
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
  const tag = (s) => [s.mode !== 'Presencial' ? s.mode : '', s.type === 'Recurrente' ? (+s.reps ? `Pack de ${s.reps} sesiones` : `Se repite cada ${s.freq > 1 ? s.freq + ' semanas' : 'semana'}`) : '', s.type === 'Por cupos' ? 'Grupal · por cupos' : '', s.type === 'De fecha variable' ? 'Fecha especial' : ''].filter(Boolean).join(' · ');
  const priceTxt = (s, staffId) => !b.showPrices || !s ? '' : s.priceTBD ? 'A definir' : money(staffId ? priceOf(s.id, staffId) : s.price);

  if (!step) {
    const n = localNow(), w = wd(n.date);
    const openNow = info.staff.some((s) => { const h = s.hours?.[w]; const rr = h?.on ? (h.ranges?.length ? h.ranges : [{ from: h.from, to: h.to }]) : []; return rr.some((r) => n.minutes >= tm(r.from) && n.minutes < tm(r.to)); });
    const ql = q.trim().toLowerCase(), catSet = cat ? new Set(info.categories.find((c) => c.id === cat)?.services || []) : null;
    const list = info.services.filter((s) => (!catSet || catSet.has(s.id)) && (!ql || s.name.toLowerCase().includes(ql)));
    return (
      <div className="pubwrap pub">
        <div className="hero">
          <div className="row" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>{b.logo && /^https:\/\//.test(b.logo) && <img src={b.logo} alt="" style={{ width: 52, height: 52, borderRadius: 14, objectFit: 'cover', flex: 'none' }} />}<h1>{b.name}</h1></div>
          {b.slogan && <p style={{ margin: 0, color: '#d6d6e4' }}>{b.slogan}</p>}
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <span className={'chip ' + (openNow ? 'ok' : 'gray')}>{openNow ? 'Abierto ahora' : 'Cerrado ahora'}</span>
            <button className="btn s" onClick={() => { setErr(''); setMsg(''); setStep('manage'); }}>Gestionar mi turno</button>
          </div>
        </div>
        {items.length > 0 && <button className="btn p" style={{ width: '100%', marginBottom: 10 }} onClick={() => setStep('review')}>Volver a mi reserva ({items.length})</button>}
        {err && <p className="err">{err}</p>}
        {!b.online && <p className="err">La reserva online está pausada por el momento.</p>}
        <div className="seg" style={{ marginBottom: 12, width: '100%' }}>
          {[['servicios', 'Servicios'], ['profesionales', 'Equipo'], ['ubicacion', 'Ubicación']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} style={{ flex: 1 }} onClick={() => setTab(k)}>{l}</button>))}
        </div>
        {tab === 'servicios' && <>
          {info.services.length > 5 && <input type="search" placeholder="Buscar servicio…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} />}
          {info.categories.length > 0 && <div className="scroll chips">
            <button className={'btn s' + (!cat ? ' p' : '')} onClick={() => setCat('')}>Todos</button>
            {info.categories.map((c) => <button key={c.id} className={'btn s' + (cat === c.id ? ' p' : '')} onClick={() => setCat(c.id)}>{c.name} ({c.services.length})</button>)}
          </div>}
          <div className="list">{list.map((s) => (
            <div key={s.id} className="card svc">
              <button className="pick" disabled={!b.online} onClick={() => pick(info, s.id)}>
                <span><b>{s.name}</b><br /><span className="note">{dl(s.dur)}{tag(s) ? ' · ' + tag(s) : ''}</span></span>
                <b className="num">{priceTxt(s)}</b>
              </button>
              {(s.desc || s.images.length > 0) && <button className="btn s info" aria-label={'Ver detalle de ' + s.name} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)}>i</button>}
              {open === s.id && <div className="detail">
                {s.desc && <p className="mut" style={{ whiteSpace: 'pre-line', margin: '0 0 8px' }}>{s.desc}</p>}
                {s.images.length > 0 && <div className="scroll" style={{ display: 'flex', gap: 8 }}>{s.images.map((u) => <img key={u} src={u} alt="" style={{ height: 150, borderRadius: 10 }} />)}</div>}
              </div>}
            </div>))}
            {!list.length && <p className="mut">No encontramos servicios.</p>}</div>
        </>}
        {tab === 'profesionales' && <div className="list">{info.staff.map((s) => (
          <div key={s.id} className="card row" style={{ justifyContent: 'flex-start' }}>{s.photo ? <img src={s.photo} alt="" className="av" style={{ objectFit: 'cover' }} /> : <span className="av" style={{ background: s.color }}>{s.name[0]}</span>}<b>{s.name}</b></div>))}</div>}
        {tab === 'ubicacion' && <div className="card"><b>{b.address}</b><br />
          <a href={'https://www.google.com/maps/search/' + encodeURIComponent(b.address)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
          {b.phone && <p><a href={waLink(b.phone)} target="_blank" rel="noopener noreferrer">WhatsApp: {b.phone}</a></p>}</div>}
      </div>
    );
  }

  const titles = { staff: '¿Con quién?', datetime: mg.resched ? 'Nuevo horario' : 'Día y horario', review: 'Confirmar reserva', done: '¡Turno reservado!', manage: 'Gestionar mi turno' };
  const svc = svcMap[cur.serviceId];
  const day = avail && cur.date ? avail[cur.date] : null;
  const slots = day?.slots || [];
  const group = (label, l) => l.length ? <><h2>{label}</h2><div className="slots">{l.map((x) => (
    <button key={x.time} className={cur.time === x.time ? 'on' : ''} onClick={() => setCur({ ...cur, time: x.time, who: x.who })}>{x.time}</button>))}</div></> : null;

  return (
    <div className="wiz">
      <div className="wh"><button onClick={back} aria-label="Volver">←</button><h2>{titles[step]}</h2><button onClick={() => { setStep(null); setErr(''); setMg({ ...mg, appts: null, resched: null }); }} aria-label="Cerrar">✕</button></div>
      <div className="wb">
        {err && <p className="err">{err}</p>}{msg && step === 'manage' && <p className="okmsg">{msg}</p>}

        {step === 'staff' && <div className="list">
          {staffFor(svc).length > 1 && <button className="card pick" onClick={() => { setCur({ ...cur, staffId: 'any' }); setStep('datetime'); }}><b>Cualquiera del equipo</b><span>›</span></button>}
          {staffFor(svc).map((s) => <button key={s.id} className="card pick" onClick={() => { setCur({ ...cur, staffId: s.id }); setStep('datetime'); }}>
            <span className="row" style={{ justifyContent: 'flex-start' }}>{s.photo ? <img src={s.photo} alt="" className="av" style={{ objectFit: 'cover' }} /> : <span className="av" style={{ background: s.color }}>{s.name[0]}</span>}<b>{s.name}</b></span><b className="num">{priceTxt(svc, s.id)}</b></button>)}
        </div>}

        {step === 'datetime' && <>
          <p style={{ margin: '0 0 10px' }}><b>{svc?.name}</b>{cur.staffId && cur.staffId !== 'any' ? ' · ' + (staffMap[cur.staffId]?.name || '') : ''}</p>
          <div className="row" style={{ marginBottom: 10 }}><b>{MN[pd(week).getMonth()]}</b><button className="btn s" onClick={firstAvailable} disabled={busy}>Primer día libre</button></div>
          <div className="wk2">
            <button className="arr" aria-label="Semana anterior" disabled={week <= monday(today())} onClick={() => setWeek(addD(week, -7))}>‹</button>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addD(week, i), st = avail?.[d]?.status, past = d < today(); return (
              <button key={d} className={d === cur.date ? 'on' : past ? '' : DAYCLS[st] || ''} disabled={past} onClick={() => setCur({ ...cur, date: d, time: '' })}><small>{DN[i]}</small><br /><b>{pd(d).getDate()}</b></button>); })}
            <button className="arr" aria-label="Semana siguiente" onClick={() => setWeek(addD(week, 7))}>›</button>
          </div>
          <p className="note legend"><span className="dot" style={{ background: 'var(--ok)' }} />Con turnos <span className="dot" style={{ background: 'var(--bad)' }} />Completo <span className="dot" style={{ background: '#2a2a31' }} />No atiende</p>
          <div>
            {!avail ? <p className="mut">Buscando horarios…</p>
              : !cur.date ? <div className="empty"><b>Elegí un día</b></div>
              : slots.length ? <>{group('Mañana', slots.filter((x) => tm(x.time) < 720))}{group('Tarde', slots.filter((x) => tm(x.time) >= 720))}</>
              : <p className="empty">{day?.status === 'off' ? 'Ese día no se atiende.' : `No quedan turnos el ${dd(cur.date)}.`}</p>}
          </div>
        </>}

        {step === 'review' && <form id="bookf" onSubmit={book} className="fg">
          <div className="list">{items.map((it, i) => { const s = svcMap[it.serviceId]; return (
            <div key={i} className="card">
              <div className="row"><b>{s?.name}</b><b className="num">{priceTxt(s, it.staffId)}</b></div>
              <div className="mut">{dd(it.date)} · {it.time} hs · {staffMap[it.staffId]?.name}</div>
              {s?.type === 'Recurrente' && <p className="note" style={{ margin: '4px 0' }}>{+s.reps ? `Reservás ${s.reps} sesiones, el mismo día y horario` : 'Reservás el mismo día y horario todas las semanas'}{s.freq > 1 ? ` (cada ${s.freq} semanas)` : ''}.</p>}
              <div className="row"><span className="note">{s?.mode === 'A domicilio' ? 'A domicilio' : b.address}</span><button type="button" className="btn s" onClick={() => { const n = items.filter((_, j) => j !== i); setItems(n); setCoupon(null); if (!n.length) setStep(null); }}>Quitar</button></div>
            </div>); })}</div>
          <button type="button" className="btn" onClick={() => setStep(null)}>+ Añadir otro servicio</button>
          <h2>Tus datos</h2>
          <div className="fg2">
            <label className="f">Nombre<input required value={form.first} onChange={(e) => setForm({ ...form, first: e.target.value })} autoComplete="given-name" /></label>
            <label className="f">Apellido<input required value={form.last} onChange={(e) => setForm({ ...form, last: e.target.value })} autoComplete="family-name" /></label>
            <label className="f">WhatsApp<input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="221 555 0000" autoComplete="tel" inputMode="tel" /></label>
            <label className="f">Email (opcional, para recordatorios)<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
          </div>
          {needsAddress && <label className="f">Domicilio donde se hace el servicio<input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} autoComplete="street-address" /></label>}
          <label className="f">Mensaje para la peluquería (opcional)<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="card row" style={{ flexWrap: 'nowrap' }}><input placeholder="Código de descuento" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /><button type="button" className="btn" onClick={applyCoupon}>Aplicar</button></div>
          {coupon && <span className="chip ok">Cupón {coupon.code}: − {money(discount())}</span>}
          {b.terms.length > 0 && <div className="card"><b>Términos y condiciones</b><ol style={{ paddingLeft: 20 }}>{b.terms.map((t, i) => <li key={i}>{t}</li>)}</ol>
            <label className="ck"><input type="checkbox" required checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} />Acepto los términos y condiciones</label></div>}
          {b.policy && <p className="note">{b.policy}</p>}
        </form>}

        {step === 'done' && result && <div className="fg">
          <div className="card" style={{ textAlign: 'center' }}>
            <h1>¡Listo, {form.first}!</h1>
            <div className="list" style={{ textAlign: 'left', margin: '12px 0' }}>{result.appts.map((a, i) => <div key={i} className="card"><b>{a.service}</b><br />{dd(a.date)} · {a.time} hs · {staffMap[a.staffId]?.name}{a.series > 1 ? ` · ${a.series} turnos reservados` : ''}</div>)}</div>
            <p style={{ margin: 0 }}>Código para gestionar tu turno</p><b style={{ fontSize: 26, letterSpacing: 3 }}>{result.token}</b>
            <p className="note">Guardalo: con este código podés cancelar o reprogramar.</p>
          </div>
          {result.depositMsg && <div className="card deposit"><h2>Falta la seña</h2><p style={{ whiteSpace: 'pre-line', margin: '0 0 10px' }}>{result.depositMsg}</p>
            <div className="row" style={{ justifyContent: 'flex-start' }}>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(result.depositMsg).then(() => setMsg('Copiado'), () => {})}>Copiar datos</button>
              {result.businessPhone && <a className="btn g" href={waLink(result.businessPhone, `Hola! Reservé ${result.appts.map((a) => `${a.service} el ${dd(a.date)} a las ${a.time}`).join(' y ')} (código ${result.token}). Te paso el comprobante de la seña.`)} target="_blank" rel="noopener noreferrer">Enviar comprobante por WhatsApp</a>}
              {msg && <span className="note">{msg}</span>}</div></div>}
          <button className="btn p" onClick={() => { setStep(null); setResult(null); setMsg(''); }}>Volver al inicio</button>
        </div>}

        {step === 'manage' && <>
          <form onSubmit={findMine} className="row" style={{ marginBottom: 12, flexWrap: 'nowrap' }}>
            <input value={mg.code} onChange={(e) => setMg({ ...mg, code: e.target.value.toUpperCase() })} placeholder="Código de reserva" style={{ textTransform: 'uppercase' }} required />
            <button className="btn p" disabled={busy}>Buscar</button>
          </form>
          {mg.appts && <div className="list">{mg.appts.map((a) => <div key={a.id} className="card">
            <b>{a.service}</b>{a.series && <span className="chip" style={{ marginLeft: 6 }}>Sesión {a.series}</span>}<br />{dd(a.date)} · {a.time} hs · {staffMap[a.staffId]?.name}
            <div className="row" style={{ marginTop: 8, justifyContent: 'flex-start' }}>
              {a.canReschedule && <button className="btn s" onClick={() => { setMg({ ...mg, resched: a }); setCur({ serviceId: a.serviceId, staffId: a.staffId, date: a.date, time: '' }); setWeek(monday(a.date)); setStep('datetime'); }}>Reprogramar</button>}
              {a.canCancel && <button className="btn s d" disabled={busy} onClick={() => cancel(a.id)}>{mg.confirm === a.id ? 'Sí, anular' : 'Anular'}</button>}
              {!a.canCancel && !a.canReschedule && <span className="note">Para cambios, escribinos por WhatsApp.</span>}
            </div></div>)}
            {!mg.appts.length && <p className="mut">No tenés turnos próximos.</p>}
          </div>}
        </>}
      </div>
      {step === 'datetime' && <div className="wf"><div><b>{cur.time ? `${dd(cur.date)} · ${cur.time}` : svc?.name}</b><small>{priceTxt(svc, cur.who || cur.staffId)}</small></div>
        <button className="btn p" disabled={!cur.time || busy} onClick={confirmTime}>{mg.resched ? 'Confirmar' : 'Continuar'}</button></div>}
      {step === 'review' && <div className="wf"><div><b>{items.length} servicio{items.length > 1 ? 's' : ''}</b>{b.showPrices && <small>Total {money(total - discount())}</small>}</div>
        <button className="btn p" form="bookf" disabled={busy || !items.length}>{busy ? 'Reservando…' : 'Reservar turno'}</button></div>}
    </div>
  );
}
