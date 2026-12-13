export default function Contact({ data, onSubmit, formStatus }) {
  return (
    <section className="container section contact-section">
      <div className="section-heading">
        <p className="section-kicker">Hablemos</p>
        <h2 className="section-title">Contacto</h2>
      </div>
      <div className="contact-grid">
        <div className="modern-card contact-card">
          <h3>Información de contacto</h3>
          <p><strong>Email:</strong> {data.email}</p>
          <p><strong>Ubicación:</strong> {data.location}</p>
          <div className="buttons-row contact-links">
            {data.social_links.linkedin && (
              <a href={data.social_links.linkedin} target="_blank" rel="noreferrer" className="btn btn-outline">LinkedIn</a>
            )}
            {data.social_links.github && (
              <a href={data.social_links.github} target="_blank" rel="noreferrer" className="btn btn-outline">GitHub</a>
            )}
          </div>
        </div>

        <form className="modern-card form-card" onSubmit={onSubmit}>
          <input name="name" placeholder="Nombre completo" required />
          <input name="email" type="email" placeholder="Email" required />
          <input name="subject" placeholder="Asunto" />
          <textarea name="message" placeholder="Mensaje" rows="6" required></textarea>
          <button className="btn btn-primary" type="submit">Enviar Mensaje</button>
          {formStatus && <p className="form-status">{formStatus.message}</p>}
        </form>
      </div>
    </section>
  );
}
