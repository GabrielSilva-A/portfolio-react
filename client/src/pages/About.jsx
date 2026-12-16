export default function About({ data }) {
  const journey = [
    ...data.education.map(item => ({title:item.degree,period:item.period,description:item.institution,icon:'fas fa-graduation-cap'})),
    ...data.experience.map(item => ({title:item.position,period:item.period,description:[item.company,item.description].filter(Boolean).join(' · '),icon:'fas fa-briefcase'}))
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

      {journey.length === 0 && <p>Todavía no hay registros de trayectoria publicados.</p>}
      <div className="learning-timeline">
        {journey.map((item, index) => (
          <div className={`timeline-item ${index % 2 === 0 ? 'left' : 'right'}`} key={index}>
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

    </section>
  );
}
