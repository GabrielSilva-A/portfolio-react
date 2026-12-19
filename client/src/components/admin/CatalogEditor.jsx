import { useEffect, useRef, useState } from 'react';
import { catalogRequest } from '../../services/adminCatalogApi';

const empty = resource => resource === 'categories'
  ? { nombre: '', descripcion: '', orden: '0' }
  : { nombre: '', descripcion: '', categoria_id: '', icono: '', sitio_web: '' };
const draftFrom = (resource, row) => Object.fromEntries(Object.entries(empty(resource)).map(([key, value]) => [key, String(row?.[key] ?? value)]));
function payloadFrom(resource, draft) {
  return Object.fromEntries(Object.entries(draft).map(([key, value]) => [key,
    key === 'orden' ? Number(value) : ['nombre', 'categoria_id'].includes(key) ? value.trim() : value.trim() || null]));
}
export default function CatalogEditor({ onSessionExpired, onSavingChange }) {
  const [resource, setResource] = useState('categories');
  const [data, setData] = useState({ categories: [], technologies: [] });
  const [draft, setDraft] = useState(() => empty('categories'));
  const [id, setId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const lock = useRef(false);
  function handleError(err) {
    if ([401, 403].includes(err.status)) onSessionExpired();
    else setError(err.status === 409 ? 'Nombre duplicado o recurso vinculado a otros registros.' :
      err.status === 422 ? 'Revisá los campos ingresados.' :
      'No se pudo confirmar la operación. Recargá los datos antes de repetirla.');
  }
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(['categories', 'technologies'].map(key => catalogRequest(key, 'GET', undefined, undefined, controller.signal)))
      .then(([categories, technologies]) => {
        if (!controller.signal.aborted) { setData({ categories, technologies }); setReady(true); }
      }).catch(err => { if (!controller.signal.aborted) handleError(err); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt, onSessionExpired]);
  function reset(next = resource) { setId(null); setDraft(empty(next)); }
  function reload() { setReady(false); setLoading(true); setError(''); reset(); setAttempt(n => n + 1); }
  async function mutate(method, rowId, payload) {
    if (lock.current || !ready) return;
    lock.current = true; setSaving(true); onSavingChange(true); setError(''); setSuccess('');
    try {
      const row = await catalogRequest(resource, method, rowId, payload);
      setData(previous => ({ ...previous, [resource]: method === 'DELETE'
        ? previous[resource].filter(item => item.id !== rowId)
        : [...previous[resource].filter(item => item.id !== row.id), row].sort((a,b) =>
          (resource === 'categories' ? a.orden - b.orden : a.nombre.localeCompare(b.nombre)) || a.id.localeCompare(b.id)) }));
      reset(); setSuccess('Operación completada.');
    } catch (err) { handleError(err); if (![409,422].includes(err.status)) setReady(false); }
    finally { lock.current = false; setSaving(false); onSavingChange(false); }
  }
  const category = resource === 'categories';
  const disabled = loading || saving || !ready;
  const change = event => setDraft(previous => ({ ...previous, [event.target.name]: event.target.value }));
  return <section className="cms-card">
    <div className="cms-actions">
      <button type="button" className="btn btn-primary" disabled={saving} aria-pressed={category} onClick={() => { setResource('categories'); reset('categories'); setSuccess(''); }}>Categorías</button>
      <button type="button" className="btn btn-primary" disabled={saving} aria-pressed={!category} onClick={() => { setResource('technologies'); reset('technologies'); setSuccess(''); }}>Tecnologías</button>
      <button type="button" disabled={loading || saving} onClick={reload}>Recargar datos</button>
    </div>
    {loading && <p role="status">Cargando catálogo…</p>}
    {error && <p role="alert" className="cms-error">{error}</p>}
    {success && <p role="status" className="cms-success">{success}</p>}
    <h2>{id ? 'Editar' : 'Crear'} {category ? 'categoría' : 'tecnología'}</h2>
    <form className="cms-profile-form" onSubmit={event => { event.preventDefault(); mutate(id ? 'PATCH' : 'POST', id, payloadFrom(resource, draft)); }}>
      <div className="cms-field"><label htmlFor="catalog-name">Nombre *</label><input id="catalog-name" name="nombre" required maxLength={100} value={draft.nombre} onChange={change} disabled={disabled}/></div>
      <div className="cms-field"><label htmlFor="catalog-description">Descripción</label><textarea id="catalog-description" name="descripcion" maxLength={20000} value={draft.descripcion} onChange={change} disabled={disabled}/></div>
      {category ? <div className="cms-field"><label htmlFor="catalog-order">Orden</label><input id="catalog-order" name="orden" type="number" min={0} max={2147483647} step={1} required value={draft.orden} onChange={change} disabled={disabled}/></div> :
        <>
          <div className="cms-field"><label htmlFor="catalog-category">Categoría *</label><select id="catalog-category" name="categoria_id" required value={draft.categoria_id} onChange={change} disabled={disabled}><option value="">Seleccioná una categoría</option>{data.categories.map(row => <option key={row.id} value={row.id}>{row.nombre}</option>)}</select></div>
          <div className="cms-field"><label htmlFor="catalog-icon">Icono</label><input id="catalog-icon" name="icono" maxLength={150} value={draft.icono} onChange={change} disabled={disabled}/></div>
          <div className="cms-field"><label htmlFor="catalog-url">Sitio web</label><input id="catalog-url" name="sitio_web" type="url" maxLength={2048} value={draft.sitio_web} onChange={change} disabled={disabled}/></div>
        </>}
      <div className="cms-field-full cms-actions"><button className="btn btn-primary" disabled={disabled || (!category && !data.categories.length)}>{saving ? 'Guardando…' : 'Guardar'}</button><button type="button" disabled={saving} onClick={() => reset()}>Cancelar</button></div>
    </form>
    <h2>{category ? 'Categorías' : 'Tecnologías'} existentes</h2>
    {ready && !data[resource].length && <p>No hay registros.</p>}
    <ul>{data[resource].map(row => <li key={row.id}>
      <strong>{row.nombre}</strong>{!category && ' — ' + (data.categories.find(item => item.id === row.categoria_id)?.nombre ?? '')}
      <div className="cms-actions"><button type="button" disabled={disabled} onClick={() => { setId(row.id); setDraft(draftFrom(resource, row)); setSuccess(''); }}>Editar</button>
      <button type="button" disabled={disabled} onClick={() => { if (window.confirm('¿Eliminar ' + row.nombre + '?')) mutate('DELETE', row.id); }}>Eliminar</button></div>
    </li>)}</ul>
  </section>;
}
