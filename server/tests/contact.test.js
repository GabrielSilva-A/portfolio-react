import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('POST /api/contact', () => {

  it('API-007: rechaza un formulario vacío', async () => {
    const response = await request(app)
      .post('/api/contact')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('API-008: rechaza un formulario sin nombre', async () => {
    const response = await request(app)
      .post('/api/contact')
      .send({
        email: 'test@example.com',
        message: 'Mensaje de prueba'
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('API-009: rechaza un formulario sin email', async () => {
    const response = await request(app)
      .post('/api/contact')
      .send({
        name: 'Usuario de prueba',
        message: 'Mensaje de prueba'
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('API-010: rechaza un formulario sin mensaje', async () => {
    const response = await request(app)
      .post('/api/contact')
      .send({
        name: 'Usuario de prueba',
        email: 'test@example.com'
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

});
