import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getPortfolioData, submitContactForm } from '../src/services/portfolioApi';
import Contact from '../src/pages/Contact';
import data from '../src/portfolioData';

afterEach(() => vi.unstubAllGlobals());

it('informa un fallo HTTP en vez de mostrar una copia desactualizada', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
  await expect(getPortfolioData()).rejects.toThrow();
});

it('rechaza un portfolio incompleto y admite volver a consultar', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json(data)));
  await expect(getPortfolioData()).rejects.toThrow();
  expect(await getPortfolioData()).toEqual(data);
});

it('en GitHub Pages ofrece correo directo sin llamar a la API', async () => {
  vi.stubGlobal('window', { location: { hostname: 'usuario.github.io' } });
  vi.stubGlobal('fetch', vi.fn());
  expect(await getPortfolioData()).toEqual(data);
  const html = renderToStaticMarkup(<Contact data={data} />);
  expect(html).toContain('mailto:' + data.email);
  expect(html).not.toContain('<form');
  expect((await submitContactForm({})).success).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  [200, true, true],
  [200, false, false],
  [500, true, false],
  [200, 'false', false]
])('contacto con HTTP %i y success=%s devuelve %s', async (status, success, expected) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success }, { status })));
  expect((await submitContactForm({})).success).toBe(expected);
});

it('no confirma envíos ante fallos de red o respuestas inválidas', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response('<html>')));
  for (let i = 0; i < 2; i++) {
    expect((await submitContactForm({})).success).toBe(false);
  }
});

it.each([
  { technologies: 'React' },
  { technologies: ['React', 42] },
  { title: null },
  { image: 42 }
])('rechaza proyectos con datos incompatibles %j', async invalidFields => {
  const projects = [{ ...data.projects[0], ...invalidFields }];
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...data, projects })));
  await expect(getPortfolioData()).rejects.toThrow('incompleta');
});

it('admite un proyecto sin imagen y sin tecnologías', async () => {
  const { image, ...project } = data.projects[0];
  const projects = [{ ...project, technologies: [] }];
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...data, projects })));
  expect((await getPortfolioData()).projects).toEqual(projects);
});

it('distinguishes an unconfigured profile from a network failure', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null,{status:404})));
  await expect(getPortfolioData()).rejects.toThrow('PORTFOLIO_NOT_CONFIGURED');
});
it('accepts a configured profile with empty public lists', async () => {
  const empty={...data,projects:[],skills:[],experience:[],education:[],social_links:{}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json(empty)));
  expect(await getPortfolioData()).toEqual(empty);
});

const publicExperience={technology:'React',necesidad:'Necesidad',aprendizaje:'Aprendizaje',aplicacion:'Aplicación',resultado:null};
it.each([[],[publicExperience],[{...publicExperience,resultado:'Resultado'}]].map(value=>[value]))('accepts valid public experiences %#',async technologyExperiences=>{
  const projects=[{...data.projects[0],technologies:['React'],technologyExperiences}];
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({...data,projects})));
  expect((await getPortfolioData()).projects).toEqual(projects);
});
it.each([
  null, {}, [null], [{...publicExperience,necesidad:null}],
  [{...publicExperience,aprendizaje:' '}], [{...publicExperience,aplicacion:42}],
  [{...publicExperience,resultado:42}], [{...publicExperience,technology:'Python'}],
  [publicExperience,publicExperience],
  [{technology:'React',necesidad:'N',aprendizaje:'A',aplicacion:'A'}]
].map(value=>[value]))('rejects invalid public experiences %#',async technologyExperiences=>{
  const projects=[{...data.projects[0],technologies:['React'],technologyExperiences}];
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({...data,projects})));
  await expect(getPortfolioData()).rejects.toThrow('incompleta');
});
