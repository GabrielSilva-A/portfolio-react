import type { Project } from '../project';
const icons = ['laptop-code', 'mobile-alt', 'database', 'server'];

interface ProjectCardProps {
  project: Project;
  index: number;
}

export default function ProjectCard({ project, index }: ProjectCardProps) {
  return (
    <div className="modern-card">
      <div className="card-gradient-header">
        <i className={`fas fa-${icons[index % icons.length]}`}></i>
      </div>
      <div className="card-body">
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        <div className="tech-list">
          {project.technologies.map((tech) => <span key={tech}>{tech}</span>)}
        </div>
        <div className="buttons-row">
          <a href={project.github_url} target="_blank" rel="noreferrer" className="btn btn-outline">Código</a>
          {project.demo_url !== '#' && <a href={project.demo_url} target="_blank" rel="noreferrer" className="btn btn-primary">Demo</a>}
        </div>
      </div>
    </div>
  );
}
