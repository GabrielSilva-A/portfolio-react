import { NavLink } from 'react-router-dom';
import ProjectCard from '../components/ProjectCard';

export default function Home({ data }) {
  const categories = [...new Set(data.skills.map((skill) => skill.category))];

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="hero-badge">Perfil profesional</div>
            <h1>{data.name}</h1>
            <h2>{data.title}</h2>
            <p>{data.about}</p>
            <div className="hero-highlights">
              <span><i className="fas fa-code"></i> Tecnologías y proyectos</span>
              <span><i className="fas fa-rocket"></i> Aprendizaje continuo</span>
            </div>
            <div className="hero-buttons">
              <NavLink to="/projects" className="btn btn-light">Ver Proyectos</NavLink>
              <NavLink to="/contact" className="btn btn-outline">Contacto</NavLink>
            </div>
          </div>
          <div className="hero-image-wrap">
            <div className="image-ring">
              <img
                src={`${import.meta.env.BASE_URL}profile.jpg`}
                alt="Foto de perfil"
                className="profile-image"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="skills-section section">
        <div className="container">
          <div className="section-heading">
            <p className="section-kicker">Stack y herramientas</p>
            <h2 className="section-title">Habilidades Técnicas</h2>
          </div>
          {data.skills.length === 0 && <p>Todavía no hay habilidades publicadas.</p>}
          <div className="skills-grid">
            {categories.map((category) => (
              <div className="skill-category" key={category}>
                <h4>{category}</h4>
                {data.skills.filter((skill) => skill.category === category).map((skill) => (
                  <div className="skill-item" key={skill.name}>
                    <div className="skill-icon">
                      <i className={skill.icon}></i>
                    </div>
                    <div className="skill-info">
                      <div className="skill-name">{skill.name}</div>
                      <span className={`level-badge level-${skill.level.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`}>
                        {skill.level}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="projects-section section">
        <div className="container">
          <div className="section-heading">
            <p className="section-kicker">Selección de trabajos</p>
            <h2 className="section-title">Proyectos Destacados</h2>
          </div>
          {data.projects.length === 0 && <p>Todavía no hay proyectos publicados.</p>}
          <div className="projects-grid">
            {data.projects.slice(0, 3).map((project, index) => (
              <ProjectCard key={project.title} project={project} index={index} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
