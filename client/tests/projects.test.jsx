import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import Home from '../src/pages/Home';
import Projects from '../src/pages/Projects';

const projects = [1, 2, 3, 4].map(id => ({
  title: 'Proyecto ' + id,
  description: 'Descripción de prueba',
  technologies: ['React'],
  github_url: 'https://example.test/repo/' + id,
  demo_url: id === 4 ? 'https://example.test/demo' : '#'
}));

function renderPage(Page, items = projects) {
  return renderToStaticMarkup(
    <StaticRouter location="/">
      <Page data={{ skills: [], projects: items }} />
    </StaticRouter>
  );
}

describe('Tarjetas de proyectos', () => {
  it('Inicio muestra los tres primeros proyectos en orden', () => {
    const html = renderPage(Home);
    expect(html.match(/Proyecto \d/g)).toEqual(['Proyecto 1', 'Proyecto 2', 'Proyecto 3']);
    expect(html).not.toContain('>Demo</a>');
  });

  it('Proyectos muestra el catálogo completo y solo las demos disponibles', () => {
    const html = renderPage(Projects);
    expect(html.match(/Proyecto \d/g)).toEqual(projects.map(project => project.title));
    for (const project of projects) expect(html).toContain(project.github_url);
    expect(html.match(/>Demo<\/a>/g)).toHaveLength(1);
    expect(html).toContain(projects[3].demo_url);
  });

  it('ambas páginas admiten un catálogo vacío', () => {
    for (const Page of [Home, Projects]) {
      expect(renderPage(Page, [])).not.toContain('>Código</a>');
    }
  });
});

describe('Experiencias tecnológicas públicas',()=>{
  const experience={technology:'React',necesidad:'Necesidad de prueba',aprendizaje:'Aprendizaje de prueba',aplicacion:'Aplicación de prueba',resultado:null};
  const project={...projects[0],technologies:['React','Python'],technologyExperiences:[experience]};
  it.each([Home,Projects])('solo habilita tecnologías con relato en %s',Page=>{
    const html=renderPage(Page,[project]);
    expect(html).toMatch(/<button[^>]*class="tech-experience-button"[^>]*aria-expanded="false"[^>]*>React/);
    expect(html).toContain('<span>Python</span>');
    expect(html).not.toContain('Necesidad de prueba');
    expect(html).not.toContain('tech-experience-panel');
  });
  it.each([undefined,[]])('mantiene etiquetas simples sin experiencias %#',technologyExperiences=>{
    const html=renderPage(Projects,[{...project,technologyExperiences}]);
    expect(html).toContain('<span>React</span>');
    expect(html).not.toContain('tech-experience-button');
  });
});
