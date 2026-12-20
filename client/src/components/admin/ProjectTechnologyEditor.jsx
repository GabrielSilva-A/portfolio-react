import TechnologyExperienceEditor from './TechnologyExperienceEditor';
import { useEffect, useRef, useState } from 'react';
import { catalogRequest } from '../../services/adminCatalogApi';
import { projectTechnologyRequest } from '../../services/adminProjectTechnologyApi';

export default function ProjectTechnologyEditor({ project, onSessionExpired, onSavingChange, onClose }) {
  const [experience,setExperience] = useState(null);
  const [catalog,setCatalog] = useState([]);
  const [ids,setIds] = useState([]);
  const [saved,setSaved] = useState([]);
  const [ready,setReady] = useState(false);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [error,setError] = useState('');
  const [success,setSuccess] = useState('');
  const lock = useRef(false);
  function handleError(err) {
    if ([401,403].includes(err.status)) onSessionExpired();
    else setError(err.status===409?'Conflicto de datos. Si una asociación tiene una experiencia, eliminá primero esa experiencia explícitamente. Recargá los datos.':
      err.status===422?'Selección inválida. Revisá las tecnologías.':
      'No se pudo confirmar la operación. Recargá los datos.');
  }
  useEffect(()=>{
    const controller = new AbortController();
    Promise.all([catalogRequest('technologies','GET',undefined,undefined,controller.signal),
      projectTechnologyRequest(project.id,'GET',undefined,controller.signal)])
      .then(([items,links])=>{
        if(controller.signal.aborted) return;
        const selected=links.map(link=>link.tecnologia_id);
        setCatalog(items); setIds(selected); setSaved(selected); setReady(true);
      })
      .catch(err=>{if(!controller.signal.aborted) handleError(err);})
      .finally(()=>{if(!controller.signal.aborted) setLoading(false);});
    return ()=>controller.abort();
  },[project.id,attempt,onSessionExpired]);
  const dirty = JSON.stringify(ids)!==JSON.stringify(saved);
  const disabled = !ready || loading || saving;
  function reload() {
    if(dirty && !window.confirm('¿Descartar cambios locales y recargar?')) return;
    setReady(false);setLoading(true);setError('');setSuccess('');setAttempt(n=>n+1);
  }
  function move(index,offset) {
    setIds(previous=>{const next=[...previous];const target=index+offset;
      if(target<0||target>=next.length)return previous;
      [next[index],next[target]]=[next[target],next[index]];return next;});
  }
  async function save() {
    if(lock.current||disabled||!dirty) return;
    if(!ids.length && !window.confirm('¿Desvincular todas las tecnologías? No se eliminarán del catálogo.')) return;
    lock.current=true;setSaving(true);onSavingChange(true);setError('');setSuccess('');
    try {
      const links=await projectTechnologyRequest(project.id,'PUT',ids);
      const selected=links.map(link=>link.tecnologia_id);
      setIds(selected);setSaved(selected);setSuccess('Asociaciones guardadas.');
    } catch(err) {handleError(err);if(err.status!==422)setReady(false);}
    finally {lock.current=false;setSaving(false);onSavingChange(false);}
  }
  if(experience) return <TechnologyExperienceEditor key={experience.id} project={project} technology={experience} onSessionExpired={onSessionExpired} onSavingChange={onSavingChange} onClose={()=>setExperience(null)}/>;
  return <section className="cms-card">
    <h2>Tecnologías — {project.titulo}</h2>
    <p>Seleccioná hasta 100 tecnologías del catálogo y ordenalas. Guardar asociaciones no modifica los datos del proyecto. Guardá los cambios antes de editar una experiencia.</p>
    {loading&&<p role="status">Cargando tecnologías…</p>}
    {error&&<p role="alert" className="cms-error">{error}</p>}
    {success&&<p role="status" className="cms-success">{success}</p>}
    <div className="cms-actions"><button type="button" disabled={loading||saving} onClick={reload}>Recargar datos</button>
      <button type="button" disabled={saving} onClick={()=>{if(!dirty||window.confirm('¿Descartar cambios sin guardar?'))onClose();}}>Volver a proyectos</button></div>
    <fieldset className="cms-technology-catalog" disabled={disabled}><legend>Catálogo</legend>
      {ready&&!catalog.length&&<p>No hay tecnologías disponibles.</p>}
      <div className="cms-technology-options">{catalog.map(item=><div key={item.id}><label><input type="checkbox" checked={ids.includes(item.id)}
        disabled={ids.length>=100&&!ids.includes(item.id)} onChange={event=>setIds(previous=>event.target.checked?[...previous,item.id]:previous.filter(id=>id!==item.id))}/> {item.nombre}</label></div>)}</div>
    </fieldset>
    <h3>Orden de presentación ({ids.length}/100)</h3>
    <ol className="cms-technology-order">{ids.map((id,index)=><li key={id}>{catalog.find(item=>item.id===id)?.nombre??id}
      <div className="cms-actions"><button type="button" disabled={disabled||index===0} onClick={()=>move(index,-1)}>Subir</button>
      <button type="button" disabled={disabled||index===ids.length-1} onClick={()=>move(index,1)}>Bajar</button>
      <button type="button" disabled={disabled||dirty||!saved.includes(id)} onClick={()=>setExperience({id,nombre:catalog.find(item=>item.id===id)?.nombre??id})}>Experiencia</button>
      <button type="button" className="cms-danger" disabled={disabled} onClick={()=>setIds(previous=>previous.filter(value=>value!==id))}>Quitar</button></div></li>)}</ol>
    <button type="button" className="btn btn-primary" disabled={disabled||!dirty} onClick={save}>{saving?'Guardando…':'Guardar asociaciones'}</button>
  </section>;
}
