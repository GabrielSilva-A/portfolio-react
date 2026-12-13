export default function Footer({ name, socialLinks }) {
  return (
    <footer className="footer-modern">
      <div className="container footer-content">
        <p>© 2024 {name}. Todos los derechos reservados.</p>
        <div className="social-links">
          {socialLinks.github && <a href={socialLinks.github} target="_blank" rel="noreferrer"><i className="fab fa-github"></i></a>}
          {socialLinks.linkedin && <a href={socialLinks.linkedin} target="_blank" rel="noreferrer"><i className="fab fa-linkedin"></i></a>}
        </div>
      </div>
    </footer>
  );
}
