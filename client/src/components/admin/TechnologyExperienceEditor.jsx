import {useEffect,useRef,useState} from 'react';
import {technologyExperienceRequest} from '../../services/adminTechnologyExperienceApi';
const fields=[['necesidad','Necesidad'],['aprendizaje','Aprendizaje'],['aplicacion','Aplicación'],['resultado','Resultado (opcional)']];
const empty=()=>({necesidad:null,aprendizaje:null,aplicacion:null,resultado:null,visible:false});
const draftOf=row=>row?Object.fromEntries([...fields.map(([key])=>key),'visible'].map(key=>[key,row[key]])):empty();
export default function TechnologyExperienceEditor({project,technology,onSessionExpired,onSavingChange,onClose}){
 const [draft,setDraft]=useState(empty),[saved,setSaved]=useState(empty),[exists,setExists]=useState(false);
 const [loading,setLoading]=useState(true),[ready,setReady]=useState(false),[saving,setSaving]=useState(false),[attempt,setAttempt]=useState(0);
 const [error,setError]=useState(''),[success,setSuccess]=useState('');
 const lock=useRef(false);
 const dirty=JSON.stringify(draft)!==JSON.stringify(saved);
 const invalid=fields.some(([key])=>[...(draft[key]??'')].length>20000||(draft[key]??'').includes('\0'))||(draft.visible&&fields.slice(0,3).some(([key])=>!draft[key]?.trim()));
 function handleError(err){
  if([401,403].includes(err.status))onSessionExpired();
  else setError(err.status===422?'Revisá los campos y requisitos de publicación.':err.status===404?'La asociación o experiencia ya no existe. Recargá los datos.':err.status===409?'Conflicto de datos. Recargá antes de continuar.':'No se pudo confirmar la operación. Recargá los datos.');
 }
 useEffect(()=>{
  const controller=new AbortController();
  technologyExperienceRequest(project.id,technology.id,'GET',undefined,controller.signal).then(row=>{
   if(controller.signal.aborted)return;
   const value=draftOf(row);setDraft(value);setSaved(value);setExists(!!row);setReady(true);
  }).catch(err=>{if(!controller.signal.aborted)handleError(err);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[project.id,technology.id,attempt,onSessionExpired]);
 function reload(){
  if(dirty&&!window.confirm('¿Descartar cambios y recargar?'))return;
  setReady(false);setLoading(true);setError('');setSuccess('');setAttempt(n=>n+1);
 }
 async function mutate(method){
  if(lock.current||!ready||loading||saving||(method==='PUT'&&(invalid||(exists&&!dirty))))return;
  if(method==='DELETE'&&!window.confirm('¿Eliminar definitivamente esta experiencia? La tecnología seguirá asociada al proyecto.'))return;
  lock.current=true;setSaving(true);onSavingChange(true);setError('');setSuccess('');
  try{
   const row=await technologyExperienceRequest(project.id,technology.id,method,draft);
   const value=draftOf(row);setDraft(value);setSaved(value);setExists(!!row);setSuccess(method==='DELETE'?'Experiencia eliminada.':'Experiencia guardada.');
  }catch(err){handleError(err);if(err.status!==422)setReady(false);}
  finally{lock.current=false;setSaving(false);onSavingChange(false);}
 }
 return <section className="cms-card">
  <h2>Experiencia tecnológica — {technology.nombre}</h2>
  <p>{project.titulo} · {exists?(saved.visible?'Visible cuando el proyecto está publicado':'Borrador guardado'):'Sin experiencia guardada'}</p>
  {loading&&<p role="status">Cargando experiencia…</p>}
  {error&&<p role="alert" className="cms-error">{error}</p>}
  {success&&<p role="status" className="cms-success">{success}</p>}
  <div className="cms-actions"><button type="button" disabled={loading||saving} onClick={reload}>Recargar datos</button><button type="button" disabled={saving} onClick={()=>{if(!dirty||window.confirm('¿Descartar cambios sin guardar?'))onClose();}}>Volver a tecnologías</button></div>
  <form className="cms-form" onSubmit={event=>{event.preventDefault();mutate('PUT');}}>
   <fieldset className="cms-experience-fields" disabled={!ready||loading||saving}>
    <legend>Relato de aprendizaje y aplicación</legend>
    {fields.map(([key,label])=><label className="cms-experience-field" key={key}><span className="cms-experience-field-heading"><span>{label}</span><small>{[...(draft[key]??'')].length}/20000</small></span><textarea rows={5} value={draft[key]??''} onChange={event=>setDraft(previous=>({...previous,[key]:event.target.value||null}))}/></label>)}
    <label className="cms-experience-visibility"><input type="checkbox" checked={draft.visible} onChange={event=>setDraft(previous=>({...previous,visible:event.target.checked}))}/> Visible en el portfolio cuando el proyecto esté publicado</label>
    <p>Para publicar, completá necesidad, aprendizaje y aplicación. Podés guardar un borrador incompleto.</p>
    <div className="cms-actions"><button className="btn btn-primary" type="submit" disabled={invalid||(exists&&!dirty)}>{saving?'Guardando…':'Guardar experiencia'}</button><button type="button" className="cms-danger" disabled={!exists} onClick={()=>mutate('DELETE')}>Eliminar experiencia</button></div>
   </fieldset>
  </form>
 </section>;
}
