import type { Project } from '../project';
import ProjectCard from '../components/ProjectCard';

interface ProjectsProps {
  data: { projects: Project[] };
}

export default function Projects({ data }: ProjectsProps) {
  return (
    <section className="container section">
      <div className="section-heading">
        <p className="section-kicker">Portafolio</p>
        <h2 className="section-title">Mis Proyectos</h2>
      </div>
      {data.projects.length === 0 && <p>Todavía no hay proyectos publicados.</p>}
      <div className="projects-grid">
        {data.projects.map((project, index) => (
          <ProjectCard key={project.title} project={project} index={index} />
        ))}
      </div>
    </section>
  );
}
