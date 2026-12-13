import { NavLink } from 'react-router-dom';

export default function Navbar({ name }) {
  return (
    <nav className="navbar navbar-modern">
      <div className="container nav-wrap">
        <NavLink to="/" className="brand">{name}</NavLink>
        <div className="nav-links">
          <NavLink to="/">Inicio</NavLink>
          <NavLink to="/about">Sobre mí</NavLink>
          <NavLink to="/projects">Proyectos</NavLink>
          <NavLink to="/contact">Contacto</NavLink>
        </div>
      </div>
    </nav>
  );
}
