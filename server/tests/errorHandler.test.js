import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';

const requireCjs = createRequire(import.meta.url);
const app = requireCjs('../app.js');

describe('Middleware de errores', () => {
  it('responde JSON sin exponer detalles cuando el cuerpo JSON es inválido', async () => {
    const response = await request(app)
      .post('/api/contact')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, message: 'Solicitud inválida.' });
  });
});
