import ProfileEditor from './ProfileEditor';

const upcoming = ['Categorías y tecnologías', 'Proyectos', 'Asociación de tecnologías',
  'Habilidades', 'Experiencia laboral', 'Educación', 'Redes sociales', 'Publicación y visibilidad'];

export default function CmsPanel({ onSessionExpired, onSavingChange, onLogout, busy }) {
  return <div className="cms-layout">
    <aside className="cms-sidebar" aria-label="Módulos del CMS">
      <h2>Contenido</h2>
      <ul>
        <li className="cms-current" aria-current="page">Perfil personal</li>
        {upcoming.map(name => <li key={name} className="cms-pending">{name}<small>Pendiente</small></li>)}
      </ul>
      <button className="cms-logout" onClick={onLogout} disabled={busy}>Cerrar sesión</button>
    </aside>
    <div className="cms-main">
      <header className="cms-heading"><h1>Perfil personal</h1><p>Administrá la información que se guarda en PostgreSQL.</p></header>
      <ProfileEditor onSessionExpired={onSessionExpired} onSavingChange={onSavingChange}/>
      <p className="cms-note">Guardar el perfil no cambia la fuente del portfolio público. La activación de contenido se completa en la misión de publicación.</p>
    </div>
  </div>;
}
