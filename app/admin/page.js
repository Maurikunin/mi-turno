'use client';
import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';

export default function Admin() {
  const sb = supabaseBrowser();
  const [session, setSession] = useState(undefined);
  const [allowed, setAllowed] = useState(null);
  const [me, setMe] = useState({ role: 'Socio', staffId: '' });
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const root = useRef(null);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  // Verifica que el email esté en la tabla admins
  useEffect(() => {
    if (!session) { setAllowed(null); return; }
    sb.from('admins').select('email,role,staff_id').eq('email', session.user.email.toLowerCase()).then(({ data, error }) => {
      const row = !error && data?.[0];
      if (row) setMe({ role: row.role || 'Socio', staffId: row.staff_id || '' });
      setAllowed(!!row);
    });
  }, [session, sb]);

  // Monta el panel cuando hay sesión autorizada
  useEffect(() => {
    if (!session || !allowed || !root.current) return;
    let cleanup, dead = false;
    import('./admin-app').then(({ mountAdmin }) => {
      if (dead) return;
      cleanup = mountAdmin(root.current, sb, session.user.email, () => sb.auth.signOut(), me);
    });
    return () => { dead = true; cleanup?.(); };
  }, [session, allowed, sb, me]);

  const sendCode = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('');
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + '/admin' } });
    setBusy(false);
    if (error) setMsg(error.message); else setSent(true);
  };
  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('');
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg('El código no es válido o venció. Pedí uno nuevo.');
  };

  if (session === undefined) return <div className="login"><p className="mut">Cargando…</p></div>;

  if (!session) return (
    <div className="login">
      <div className="md" style={{ maxWidth: 420 }}>
        <h1 style={{ fontSize: 26 }}>Iniciar sesión</h1>
        <p className="mut">Ingresá a tu cuenta para administrar la agenda.</p>
        {!sent ? (
          <form onSubmit={sendCode} className="fg">
            <label className="f">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Ingresá tu email" /></label>
            <button className="btn p" disabled={busy}>{busy ? 'Enviando…' : 'Enviarme link de acceso'}</button>
            <button type="button" className="btn" onClick={() => email && setSent(true)}>Ya tengo un código</button>
          </form>
        ) : (
          <form onSubmit={verify} className="fg">
            <p>Te enviamos un email a <b>{email}</b>. Tocá el link <b>Sign in</b> desde este mismo dispositivo para entrar. Si el email trae un código, podés escribirlo acá abajo.</p>
            <label className="f">Código (opcional)<input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" /></label>
            <button className="btn p" disabled={busy}>{busy ? 'Verificando…' : 'Ingresar'}</button>
            <button type="button" className="btn" onClick={() => { setSent(false); setCode(''); }}>Usar otro email</button>
          </form>
        )}
        {msg && <p className="err">{msg}</p>}
      </div>
    </div>
  );

  if (allowed === null) return <div className="login"><p className="mut">Verificando permisos…</p></div>;
  if (!allowed) return (
    <div className="login"><div className="md" style={{ maxWidth: 420 }}>
      <h1 style={{ fontSize: 26 }}>Sin acceso</h1>
      <p><b>{session.user.email}</b> no está habilitado para el panel. Pedile al administrador que lo agregue a la tabla <code>admins</code> en Supabase.</p>
      <button className="btn" onClick={() => sb.auth.signOut()}>Cerrar sesión</button>
    </div></div>
  );

  return <div ref={root} />;
}
