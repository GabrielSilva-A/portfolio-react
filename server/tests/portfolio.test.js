import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import expectedPortfolio from './fixtures/portfolio.json';

describe('GET /api/portfolio', () => {

  it('API-001: responde con HTTP 200', async () => {
    const response = await request(app).get('/api/portfolio');

    expect(response.status).toBe(200);
  });

  it('API-002: devuelve contenido JSON', async () => {
    const response = await request(app).get('/api/portfolio');

    expect(response.headers['content-type'])
      .toMatch(/application\/json/);
  });

  it('API-003: contiene información profesional', async () => {
    const { body } = await request(app).get('/api/portfolio');

    expect(body.name).toEqual(expect.any(String));
    expect(body.title).toEqual(expect.any(String));
    expect(body.about).toEqual(expect.any(String));
    expect(body.email).toEqual(expect.any(String));
    expect(body.location).toEqual(expect.any(String));
  });

  it('API-004: contiene proyectos válidos', async () => {
    const { body } = await request(app).get('/api/portfolio');

    expect(Array.isArray(body.projects)).toBe(true);
    expect(body.projects.length).toBeGreaterThan(0);

    for (const project of body.projects) {
      expect(project.title).toEqual(expect.any(String));
      expect(project.description).toEqual(expect.any(String));
      expect(Array.isArray(project.technologies)).toBe(true);
    }
  });

  it('API-005: contiene habilidades válidas', async () => {
    const { body } = await request(app).get('/api/portfolio');

    expect(Array.isArray(body.skills)).toBe(true);
    expect(body.skills.length).toBeGreaterThan(0);

    for (const skill of body.skills) {
      expect(skill.name).toEqual(expect.any(String));
      expect(skill.category).toEqual(expect.any(String));
      expect(skill.level).toEqual(expect.any(String));
    }
  });

  it('API-006: contiene experiencia y educación', async () => {
    const { body } = await request(app).get('/api/portfolio');

    expect(Array.isArray(body.experience)).toBe(true);
    expect(Array.isArray(body.education)).toBe(true);
  });

  it('API-011: conserva la respuesta pública completa y el orden de las listas', async () => {
    const response = await request(app)
      .get('/api/portfolio')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toStrictEqual(expectedPortfolio);
  });
});
