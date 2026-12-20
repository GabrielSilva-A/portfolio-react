import { useEffect, useRef, useState } from 'react';
import { experienceRequest } from '../../services/adminExperienceApi';

const fields = [
  ['organizacion','Organización',150,'text',true],
  ['puesto','Puesto',150,'text',true],
  ['fecha_inicio','Fecha de inicio',undefined,'date',true],
  ['fecha_finalizacion','Fecha de finalización',undefined,'date'],
  ['descripcion','Descripción',20000,'textarea']
];
const empty = () => ({ ...Object.fromEntries(fields.map(([key]) => [key,''])), visible:false, orden:'0' });
const draftFrom = row => Object.fromEntries(Object.entries(empty()).map(([key,value]) =>
  [key, typeof value === 'boolean' ? row[key] === true : String(row[key] ?? value)]));
function payloadFrom(draft) {
  return Object.fromEntries(Object.entries(draft).map(([key,value]) => [key,
    key === 'orden' ? Number(value) : typeof value === 'boolean' ? value :
    ['organizacion','puesto','fecha_inicio'].includes(key) ? value.trim() : value.trim() || null]));
}
export default function ExperienceEditor({ onSessionExpired, onSavingChange }) {
  const [rows,setRows] = useState([]);
  const [draft,setDraft] = useState(empty);
  const [id,setId] = useState(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [ready,setReady] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [error,setError] = useState('');
  const [success,setSuccess] = useState('');
  const lock = useRef(false);
  function handleError(err) {
    if ([401,403].includes(err.status)) onSessionExpired();
    else setError(err.status === 409 ? 'Conflicto de datos o concurrencia. Revisá el perfil y recargá.' :
      err.status === 422 ? 'Revisá los campos obligatorios, las fechas y el orden.' :
      err.status === 404 ? 'No se encontró el perfil o la experiencia. Verificá el perfil personal y recargá.' :
      'No se pudo confirmar la operación. Recargá antes de repetirla.');
  }
  useEffect(() => {
    const controller = new AbortController();
    experienceRequest('GET',undefined,undefined,controller.signal)
      .then(items => { if (!controller.signal.aborted) { setRows(items); setReady(true); } })
      .catch(err => { if (!controller.signal.aborted) handleError(err); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  },[attempt,onSessionExpired]);
  function reset() { setId(null); setDraft(empty()); }
  function reload() { setReady(false); setLoading(true); setError(''); setSuccess(''); reset(); setAttempt(n=>n+1); }
  async function mutate(method,rowId,data) {
    if (lock.current || !ready) return;
    lock.current = true; setSaving(true); onSavingChange(true); setError(''); setSuccess('');
    try {
      const row = await experienceRequest(method,rowId,data);
      setRows(previous => method === 'DELETE' ? previous.filter(item=>item.id!==rowId) :
        [...previous.filter(item=>item.id!==row.id),row].sort((a,b)=>a.orden-b.orden || a.id.localeCompare(b.id)));
      reset(); setSuccess('Operación completada.');
    } catch (err) { handleError(err); if (![409,422].includes(err.status)) setReady(false); }
    finally { lock.current=false; setSaving(false); onSavingChange(false); }
  }
  const disabled = loading || saving || !ready;
  const invalid = !draft.organizacion.trim() || !draft.puesto.trim() || !draft.fecha_inicio ||
    (draft.fecha_finalizacion && draft.fecha_finalizacion < draft.fecha_inicio) ||
    draft.orden === '' || !Number.isInteger(Number(draft.orden)) || Number(draft.orden)<0 || Number(draft.orden)>2147483647;
  const dirty = JSON.stringify(draft) !== JSON.stringify(id ? draftFrom(rows.find(row=>row.id===id) || {}) : empty());
  const confirmDiscard = () => !dirty || window.confirm('¿Descartar los cambios sin guardar?');
  const change = event => {
    const {name,value,type,checked} = event.target;
    setDraft(previous=>({...previous,[name]:type==='checkbox'?checked:value}));
  };
  return <section className="cms-card">
    <div className="cms-actions"><button type="button" disabled={loading||saving} onClick={()=>{if(confirmDiscard()) reload();}}>Recargar datos</button></div>
    {loading && <p role="status">Cargando experiencias…</p>}
    {error && <p role="alert" className="cms-error">{error}</p>}
    {success && <p role="status" className="cms-success">{success}</p>}
    <h2>{id?'Editar experiencia':'Crear experiencia'}</h2>
    <form className="cms-profile-form" onSubmit={event=>{event.preventDefault(); if(invalid) return; mutate(id?'PATCH':'POST',id,payloadFrom(draft));}}>
      {fields.map(([key,label,maxLength,type,required])=><div className={'cms-field'+(type==='textarea'?' cms-field-full':'')} key={key}>
        <label htmlFor={'experience-'+key}>{label}{required?' *':''}</label>
        {type==='textarea'?<textarea id={'experience-'+key} name={key} maxLength={maxLength}  value={draft[key]} onChange={change} disabled={disabled}/>:
          <input id={'experience-'+key} name={key} type={type} maxLength={maxLength} required={required} value={draft[key]} onChange={change} disabled={disabled}/>}
      </div>)}
      <div className="cms-field"><label htmlFor="experience-orden">Orden</label><input id="experience-orden" name="orden" type="number" min={0} max={2147483647} step={1} required value={draft.orden} onChange={change} disabled={disabled}/></div>
      <div className="cms-field-full"><label><input type="checkbox" name="visible" checked={draft.visible} onChange={change} disabled={disabled}/> Visible en el portfolio</label><p>Sin fecha de finalización, la experiencia continúa en la actualidad. La visibilidad no cambia la fuente pública actual.</p></div>
      <div className="cms-field-full cms-actions"><button className="btn btn-primary" disabled={disabled||invalid}>{saving?'Guardando…':'Guardar'}</button><button type="button" disabled={saving} onClick={()=>{if(confirmDiscard()) reset();}}>Cancelar</button></div>
    </form>
    <h2>Experiencias existentes</h2>
    {ready&&!rows.length&&<p>No hay experiencias.</p>}
    <ul>{rows.map(row=><li key={row.id}><strong>{row.puesto}</strong> — {row.organizacion} — {row.fecha_inicio} / {row.fecha_finalizacion || 'Actualidad'} — {row.visible?'Visible':'Oculta'} — Orden: {row.orden}
      <div className="cms-actions"><button type="button" disabled={disabled} onClick={()=>{if(!confirmDiscard()) return;setId(row.id);setDraft(draftFrom(row));setSuccess('');}}>Editar</button>
      <button type="button" disabled={disabled} onClick={()=>{if(confirmDiscard() && window.confirm('¿Eliminar la experiencia '+row.puesto+' en '+row.organizacion+'? Esta acción no se puede deshacer.')) mutate('DELETE',row.id);}}>Eliminar</button></div>
    </li>)}</ul>
  </section>;
}
