import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { login, logout, adminSession } from '../services/authApi';

export default function Admin() {
  const [state, setState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    adminSession().then(() => { if (active) setState('authorized'); })
      .catch(e => { if (active) setState([401,403].includes(e.status) ? 'login' : 'unavailable'); });
    return () => { active = false; };
  }, [attempt]);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      await login(email, password);
      await adminSession();
      setState('authorized');
    } catch (e) {
      setError(e.status === 429 ? 'Demasiados intentos. Esperá antes de volver a intentar.' : [401,403].includes(e.status) ? 'No se pudo autorizar el acceso.' : 'No se pudo conectar con el servicio.');
    } finally { setPassword(''); setBusy(false); }
  }
  async function close() {
    if (busy) return;
    setBusy(true); setError('');
    try { await logout(); setState('login'); }
    catch { setError('No se pudo confirmar el cierre de sesión. Reintentá.'); }
    finally { setBusy(false); }
  }
  return <main className="admin-access">
    <Link to="/">Volver al portfolio</Link>
    <h1>Administración</h1>
    {error && <p role="alert">{error}</p>}
    {state === 'loading' && <p role="status">Verificando sesión...</p>}
    {state === 'unavailable' && <><p role="alert">Servicio no disponible.</p><button onClick={() => { setState('loading'); setAttempt(n => n+1); }}>Reintentar</button></>}
    {state === 'login' && <form onSubmit={submit}>
      <label>Correo<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} disabled={busy}/></label>
      <label>Contraseña<input type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={e => setPassword(e.target.value)} disabled={busy}/></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Verificando...' : 'Ingresar'}</button>
    </form>}
    {state === 'authorized' && <><p>Sesión administrativa verificada.</p><p>La gestión de contenido se incorporará en la próxima etapa.</p><button className="btn btn-primary" disabled={busy} onClick={close}>Cerrar sesión</button></>}
  </main>;
}
