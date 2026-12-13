import { disabledMessage, isStaticSite } from '../services/portfolioApi';

export default function Contact({ data, draft, onChange, onSubmit, formStatus }) {
  const pending = Boolean(formStatus?.pending);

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

        {isStaticSite() ? (
          <div className="modern-card form-card">
            <p>{disabledMessage}</p>
            <a className="btn btn-primary" href={`mailto:${data.email}`}>Escribirme por correo</a>
          </div>
        ) : (
          <form className="modern-card form-card" onSubmit={onSubmit} aria-busy={pending}>
            <input name="name" value={draft.name} onChange={onChange} readOnly={pending} placeholder="Nombre completo" required />
            <input name="email" value={draft.email} onChange={onChange} readOnly={pending} type="email" placeholder="Email" required />
            <input name="subject" value={draft.subject} onChange={onChange} readOnly={pending} placeholder="Asunto" />
            <textarea name="message" value={draft.message} onChange={onChange} readOnly={pending} placeholder="Mensaje" rows="6" required />
            <button className="btn btn-primary" type="submit" disabled={pending}>
              {pending ? 'Enviando…' : 'Enviar Mensaje'}
            </button>
            {formStatus?.message && (
              <p className="form-status" role={formStatus.success ? 'status' : 'alert'}>
                {formStatus.message}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
