import { useEffect, useRef, useState } from 'react';
import ProjectTechnologyEditor from './ProjectTechnologyEditor';
import { projectRequest } from '../../services/adminProjectApi';

const fields = [
  ['titulo','Título',150,'text',true], ['slug','Slug',160,'text',true],
  ['descripcion_corta','Descripción corta',300,'textarea'],
  ['descripcion_completa','Descripción completa',20000,'textarea'],
  ['problema_resuelto','Problema resuelto',20000,'textarea'],
  ['solucion_implementada','Solución implementada',20000,'textarea'],
  ['rol_desempenado','Rol desempeñado',20000,'textarea'],
  ['github_url','Repositorio',2048,'url'], ['demo_url','Demostración',2048,'url'],
  ['imagen_portada_url','URL de portada',2048,'url'],
  ['fecha_inicio','Fecha de inicio',undefined,'date'],
  ['fecha_finalizacion','Fecha de finalización',undefined,'date']
];
const empty = () => ({ ...Object.fromEntries(fields.map(([key]) => [key,''])),
  estado:'Planificado', publicado:false, destacado:false, orden:'0' });
const draftFrom = row => Object.fromEntries(Object.entries(empty()).map(([key,value]) =>
  [key, typeof value === 'boolean' ? row[key] === true : String(row[key] ?? value)]));
function payloadFrom(draft) {
  return Object.fromEntries(Object.entries(draft).map(([key,value]) => [key,
    key === 'orden' ? Number(value) : typeof value === 'boolean' ? value :
    ['titulo','slug','estado'].includes(key) ? value.trim() : value.trim() || null]));
}
export default function ProjectEditor({ onSessionExpired, onSavingChange }) {
  const [associationProject,setAssociationProject] = useState(null);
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
    else setError(err.status === 409 ? 'Slug duplicado o conflicto de datos. Revisá el slug y el perfil.' :
      err.status === 422 ? 'Revisá los campos, las fechas y la descripción corta requerida para publicar.' :
      err.status === 404 ? 'No se encontró el perfil o proyecto. Verificá el perfil personal y recargá.' :
      'No se pudo confirmar la operación. Recargá antes de repetirla.');
  }
  useEffect(() => {
    const controller = new AbortController();
    projectRequest('GET',undefined,undefined,controller.signal)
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
      const row = await projectRequest(method,rowId,data);
      setRows(previous => method === 'DELETE' ? previous.filter(item=>item.id!==rowId) :
        [...previous.filter(item=>item.id!==row.id),row].sort((a,b)=>a.orden-b.orden || a.id.localeCompare(b.id)));
      reset(); setSuccess('Operación completada.');
    } catch (err) { handleError(err); if (![409,422].includes(err.status)) setReady(false); }
    finally { lock.current=false; setSaving(false); onSavingChange(false); }
  }
  const disabled = loading || saving || !ready;
  const change = event => {
    const {name,value,type,checked} = event.target;
    setDraft(previous=>({...previous,[name]:type==='checkbox'?checked:value}));
  };
  if (associationProject) return <ProjectTechnologyEditor key={associationProject.id} project={associationProject} onSessionExpired={onSessionExpired} onSavingChange={onSavingChange} onClose={()=>setAssociationProject(null)}/>;
  return <section className="cms-card">
    <div className="cms-actions"><button type="button" disabled={loading||saving} onClick={reload}>Recargar datos</button></div>
    {loading && <p role="status">Cargando proyectos…</p>}
    {error && <p role="alert" className="cms-error">{error}</p>}
    {success && <p role="status" className="cms-success">{success}</p>}
    <h2>{id?'Editar proyecto':'Crear proyecto'}</h2>
    <form className="cms-profile-form" onSubmit={event=>{event.preventDefault(); mutate(id?'PATCH':'POST',id,payloadFrom(draft));}}>
      {fields.map(([key,label,maxLength,type,required])=><div className={'cms-field'+(type==='textarea'?' cms-field-full':'')} key={key}>
        <label htmlFor={'project-'+key}>{label}{required?' *':''}</label>
        {type==='textarea'?<textarea id={'project-'+key} name={key} maxLength={maxLength} required={key==='descripcion_corta'&&draft.publicado} value={draft[key]} onChange={change} disabled={disabled}/>:
          <input id={'project-'+key} name={key} type={type} maxLength={maxLength} required={required} pattern={key==='slug'?'[a-z0-9]+(-[a-z0-9]+)*':undefined} value={draft[key]} onChange={change} disabled={disabled}/>}
      </div>)}
      <div className="cms-field"><label htmlFor="project-estado">Estado</label><select id="project-estado" name="estado" value={draft.estado} onChange={change} disabled={disabled}>{['Planificado','En desarrollo','Finalizado'].map(value=><option key={value}>{value}</option>)}</select></div>
      <div className="cms-field"><label htmlFor="project-orden">Orden</label><input id="project-orden" name="orden" type="number" min={0} max={2147483647} step={1} required value={draft.orden} onChange={change} disabled={disabled}/></div>
      <div className="cms-field-full"><label><input type="checkbox" name="publicado" checked={draft.publicado} onChange={change} disabled={disabled}/> Publicado</label> <label><input type="checkbox" name="destacado" checked={draft.destacado} onChange={change} disabled={disabled}/> Destacado</label><p>La publicación no cambia la fuente pública actual.</p></div>
      <div className="cms-field-full cms-actions"><button className="btn btn-primary" disabled={disabled}>{saving?'Guardando…':'Guardar'}</button><button type="button" disabled={saving} onClick={reset}>Cancelar</button></div>
    </form>
    <h2>Proyectos existentes</h2>
    {ready&&!rows.length&&<p>No hay proyectos.</p>}
    <ul>{rows.map(row=><li key={row.id}><strong>{row.titulo}</strong> — {row.estado} — {row.publicado?'Publicado':'Borrador'}{row.destacado?' — Destacado':''}
      <div className="cms-actions"><button type="button" disabled={disabled} onClick={()=>{setId(row.id);setDraft(draftFrom(row));setSuccess('');}}>Editar</button>
      <button type="button" disabled={disabled} onClick={()=>setAssociationProject(row)}>Tecnologías</button>
      <button type="button" disabled={disabled} onClick={()=>{if(window.confirm('¿Eliminar '+row.titulo+'? Se eliminarán sus asociaciones, no las tecnologías.')) mutate('DELETE',row.id);}}>Eliminar</button></div>
    </li>)}</ul>
  </section>;
}
