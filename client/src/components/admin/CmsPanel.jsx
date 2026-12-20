import { useState } from 'react';
import CatalogEditor from './CatalogEditor';
import ProjectEditor from './ProjectEditor';
import ExperienceEditor from './ExperienceEditor';
import ProfileEditor from './ProfileEditor';

const upcoming = ['Habilidades', 'Educación', 'Redes sociales', 'Publicación y visibilidad'];

export default function CmsPanel({ onSessionExpired, onSavingChange, onLogout, busy }) {
  const [module, setModule] = useState('profile');
  return <div className="cms-layout">
    <aside className="cms-sidebar" aria-label="Módulos del CMS">
      <h2>Contenido</h2>
      <ul>
        <li className={module === 'profile' ? 'cms-current' : ''}><button disabled={busy} aria-current={module === 'profile' ? 'page' : undefined} onClick={() => setModule('profile')}>Perfil personal</button></li>
        <li className={module === 'catalog' ? 'cms-current' : ''}><button disabled={busy} aria-current={module === 'catalog' ? 'page' : undefined} onClick={() => setModule('catalog')}>Categorías y tecnologías</button></li>
        <li className={module === 'projects' ? 'cms-current' : ''}><button disabled={busy} aria-current={module === 'projects' ? 'page' : undefined} onClick={() => setModule('projects')}>Proyectos<small className="cms-module-note">Incluye asociaciones de tecnologías</small></button></li>
        <li className={module === 'experience' ? 'cms-current' : ''}><button disabled={busy} aria-current={module === 'experience' ? 'page' : undefined} onClick={() => setModule('experience')}>Experiencia profesional</button></li>
        {upcoming.map(name => <li key={name} className="cms-pending">{name}<small>Pendiente</small></li>)}
      </ul>
      <button className="cms-logout" onClick={onLogout} disabled={busy}>Cerrar sesión</button>
    </aside>
    <div className="cms-main">
      <header className="cms-heading"><h1>{module === 'profile' ? 'Perfil personal' : module === 'catalog' ? 'Categorías y tecnologías' : module === 'experience' ? 'Experiencia profesional' : 'Proyectos'}</h1><p>Administrá la información que se guarda en PostgreSQL.</p></header>
      {module === 'profile' ? <ProfileEditor onSessionExpired={onSessionExpired} onSavingChange={onSavingChange}/> : module === 'catalog' ? <CatalogEditor onSessionExpired={onSessionExpired} onSavingChange={onSavingChange}/> : module === 'experience' ? <ExperienceEditor onSessionExpired={onSessionExpired} onSavingChange={onSavingChange}/> : <ProjectEditor onSessionExpired={onSessionExpired} onSavingChange={onSavingChange}/>}
      <p className="cms-note">Guardar contenido no cambia la fuente del portfolio público. La activación de contenido se completa en la misión de publicación.</p>
    </div>
  </div>;
}
