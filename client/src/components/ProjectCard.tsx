import { useId, useState } from 'react';
import type { Project } from '../project';
const icons = ['laptop-code', 'mobile-alt', 'database', 'server'];

interface ProjectCardProps {
  project: Project;
  index: number;
}

export default function ProjectCard({ project, index }: ProjectCardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const panelId = useId();
  const experience = project.technologyExperiences?.find(item => item.technology === selected);
  return (
    <div className="modern-card">
      <div className="card-gradient-header">
        <i className={`fas fa-${icons[index % icons.length]}`}></i>
      </div>
      <div className="card-body">
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        <div className="tech-list">
          {project.technologies.map((tech) => project.technologyExperiences?.some(item => item.technology === tech)
            ? <button key={tech} type="button" className="tech-experience-button" aria-expanded={selected === tech} aria-controls={selected === tech ? panelId : undefined} onClick={() => setSelected(previous => previous === tech ? null : tech)}>{tech} <span aria-hidden="true">▾</span></button>
            : <span key={tech}>{tech}</span>)}
        </div>
        {experience && <section className="tech-experience-panel" id={panelId} aria-label={experience.technology}>
          <h4>{experience.technology}</h4>
          <dl>
            <dt>Necesidad</dt><dd>{experience.necesidad}</dd>
            <dt>Aprendizaje</dt><dd>{experience.aprendizaje}</dd>
            <dt>Aplicación</dt><dd>{experience.aplicacion}</dd>
            {experience.resultado?.trim() && <><dt>Resultado</dt><dd>{experience.resultado}</dd></>}
          </dl>
          <button type="button" onClick={() => setSelected(null)}>Cerrar experiencia</button>
        </section>}
        <div className="buttons-row">
          <a href={project.github_url} target="_blank" rel="noreferrer" className="btn btn-outline">Código</a>
          {project.demo_url !== '#' && <a href={project.demo_url} target="_blank" rel="noreferrer" className="btn btn-primary">Demo</a>}
        </div>
      </div>
    </div>
  );
}
