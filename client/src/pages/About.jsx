export default function About({ data }) {
  const journey = [
    {
      title: 'FreeCodeCamp - Certificación Web',
      period: 'Marzo 2023 - Diciembre 2023',
      description: 'Certificación completa en desarrollo web con HTML, CSS y JavaScript.',
      icon: 'fas fa-laptop-code'
    },
    {
      title: 'Curso de Python Inicial',
      period: 'Enero 2024 - Abril 2024',
      description: 'Fundamentos de Python, estructuras de datos y POO.',
      icon: 'fab fa-python'
    },
    {
      title: 'Teclab - Bootcamp Full Stack',
      period: 'Enero 2025 - Actualidad',
      description: 'Aprendizaje de backend con Node.js, APIs REST y React.',
      icon: 'fas fa-rocket'
    }
  ];

  return (
    <section className="container section">
      <div className="section-heading">
        <p className="section-kicker">Trayectoria</p>
        <h2 className="section-title">Mi Curva de Aprendizaje</h2>
      </div>
      <div className="about-grid">
        <div className="modern-card about-card">
          <h3>Mi Historia</h3>
          <p>{data.about}</p>
        </div>
        <div className="modern-card about-card">
          <h3>Información personal</h3>
          <p><strong>Nombre:</strong> {data.name}</p>
          <p><strong>Profesión:</strong> {data.title}</p>
          <p><strong>Ubicación:</strong> {data.location}</p>
        </div>
      </div>

      <div className="learning-timeline">
        {journey.map((item, index) => (
          <div className={`timeline-item ${index % 2 === 0 ? 'left' : 'right'}`} key={item.title}>
            <div className="timeline-content">
              <div className="course-header">
                <div className="course-icon"><i className={item.icon}></i></div>
                <div>
                  <h4>{item.title}</h4>
                  <p>{item.period}</p>
                </div>
              </div>
              <p>{item.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* <div className="experience-grid">
        {data.experience.map((exp, index) => (
          <div className="modern-card simple-card timeline-content" key={index}>
            <h3>{exp.position}</h3>
            <h4>{exp.company}</h4>
            <span className="badge">{exp.period}</span>
            <p>{exp.description}</p>
          </div>
        ))}
      </div>

      <div className="education-grid">
        {data.education.map((edu, index) => (
          <div className="modern-card simple-card timeline-content" key={index}>
            <h3>{edu.degree}</h3>
            <h4>{edu.institution}</h4>
            <span className="badge success">{edu.period}</span>
          </div>
        ))}
      </div> */}
    </section>
  );
}
