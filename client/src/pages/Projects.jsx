import ProjectCard from '../components/ProjectCard';

export default function Projects({ data }) {
  return (
    <section className="container section">
      <div className="section-heading">
        <p className="section-kicker">Portafolio</p>
        <h2 className="section-title">Mis Proyectos</h2>
      </div>
      <div className="projects-grid">
        {data.projects.map((project, index) => (
          <ProjectCard key={project.title} project={project} index={index} />
        ))}
      </div>
    </section>
  );
}
