import { useEffect, useState } from 'react';
import { getProfile, createProfile, updateProfile } from '../../services/adminProfileApi';

const fields = [
  { name: 'nombre', label: 'Nombre completo', maxLength: 100, required: true, autoComplete: 'name' },
  { name: 'titulo_profesional', label: 'Título profesional', maxLength: 150, required: true },
  { name: 'email', label: 'Correo de contacto público', maxLength: 254, required: true, type: 'email', autoComplete: 'email' },
  { name: 'ubicacion', label: 'Ubicación', maxLength: 150, autoComplete: 'address-level2' },
  { name: 'descripcion', label: 'Sobre mí', maxLength: 20000, required: true, multiline: true },
  { name: 'foto_perfil_url', label: 'URL de foto de perfil', maxLength: 2048, type: 'url' }
];
export const toDraft = profile => Object.fromEntries(fields.map(({ name }) => [name, profile?.[name] ?? '']));
export function toPayload(draft, profile = null) {
  return Object.fromEntries(fields.flatMap(({ name, required }) => {
    if (profile && draft[name] === (profile[name] ?? '')) return [];
    const value = draft[name].trim() || (required ? '' : null);
    if (profile && value === (profile[name] ?? null)) return [];
    return [[name, value]];
  }));
}
function errorMessage(error) {
  if (error.status === 409) return 'Hay un conflicto con el perfil existente. Recargá la página antes de volver a guardar. Si persiste, revisá los datos con el administrador de la base.';
  if (error.status === 422) return 'Revisá los campos indicados y volvé a intentar.';
  if (error.status === 413) return 'El contenido supera el tamaño permitido.';
  if (error.status === 404) return 'El perfil ya no existe. Recargá la página para continuar.';
  return 'No se pudo confirmar la operación. Verificá la conexión y recargá los datos antes de repetir un guardado.';
}

export default function ProfileEditor({ onSessionExpired, onSavingChange }) {
  const [profile, setProfile] = useState(null);
  const [draft, setDraft] = useState(() => toDraft(null));
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [details, setDetails] = useState([]);
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getProfile(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setProfile(data); setDraft(toDraft(data)); setStatus('ready');
    }).catch(err => {
      if (controller.signal.aborted) return;
      if ([401, 403].includes(err.status)) onSessionExpired();
      else { setError(errorMessage(err)); setStatus('failed'); }
    });
    return () => controller.abort();
  }, [attempt, onSessionExpired]);

  async function save(event) {
    event.preventDefault();
    if (saving || status !== 'ready') return;
    const payload = toPayload(draft, profile);
    if (!Object.keys(payload).length) return;
    setError(''); setDetails([]); setSuccess(''); setSaving(true); onSavingChange(true);
    try {
      const saved = await (profile ? updateProfile(payload) : createProfile(payload));
      setSuccess(profile ? 'Perfil actualizado correctamente.' : 'Perfil creado correctamente.');
      setProfile(saved); setDraft(toDraft(saved));
    } catch (err) {
      if ([401, 403].includes(err.status)) onSessionExpired();
      else { setError(errorMessage(err)); setDetails(err.details ?? []); }
    } finally { setSaving(false); onSavingChange(false); }
  }

  function change(event) {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
    setDetails(previous => previous.filter(item => item.field !== name));
    setSuccess('');
  }

  if (status === 'loading') return <section className="cms-card"><p role="status">Cargando perfil…</p></section>;
  if (status === 'failed') return <section className="cms-card">
    <p role="alert" className="cms-error">{error}</p>
    <button className="btn btn-primary" onClick={() => { setError(''); setStatus('loading'); setAttempt(n => n + 1); }}>Reintentar consulta</button>
  </section>;

  const changed = Object.keys(toPayload(draft, profile)).length > 0;
  return <section className="cms-card" aria-labelledby="profile-title">
    <div className="cms-section-heading">
      <div><h2 id="profile-title">{profile ? 'Editar perfil' : 'Crear perfil personal'}</h2>
        <p>Completá tu presentación profesional. Los campos con * son obligatorios.</p></div>
      <span className="cms-status" data-existing={Boolean(profile)}>{profile ? 'Perfil guardado' : 'Sin perfil'}</span>
    </div>
    <form onSubmit={save} className="cms-profile-form">
      {fields.map(({ name, label, type, multiline, required, maxLength, autoComplete }) => {
        const invalid = details.find(item => item.field === name);
        const props = { id: 'profile-'+name, name, value: draft[name], onChange: change,
          required, maxLength, disabled: saving, 'aria-invalid': Boolean(invalid),
          'aria-describedby': invalid ? 'error-'+name : undefined };
        return <div key={name} className={multiline || name === 'foto_perfil_url' ? 'cms-field cms-field-full' : 'cms-field'}>
          <label htmlFor={props.id}>{label}{required ? ' *' : ''}</label>
          {multiline ? <textarea {...props} rows={6} /> : <input {...props} type={type || 'text'} autoComplete={autoComplete} />}
          {name === 'foto_perfil_url' && <small>Referencia opcional HTTP/HTTPS. La carga de archivos se incorporará en multimedia.</small>}
          {invalid && <small id={'error-'+name} className="cms-error">{invalid.message}</small>}
        </div>;
      })}
      <div className="cms-field-full cms-actions">
        {error && <p role="alert" className="cms-error">{error}</p>}
        {success && <p role="status" className="cms-success">{success}</p>}
        <button className="btn btn-primary" disabled={saving || !changed}>{saving ? 'Guardando…' : profile ? 'Guardar cambios' : 'Crear perfil'}</button>
      </div>
    </form>
    {profile && <div className="cms-profile-id"><small>Identificador persistido</small><code>{profile.id}</code></div>}
  </section>;
}
