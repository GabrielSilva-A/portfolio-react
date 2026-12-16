import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';

// Usar la misma instancia CommonJS de Nodemailer que carga contactMailer.
const requireCjs = createRequire(import.meta.url);
const nodemailer = requireCjs('nodemailer');
const app = requireCjs('../app.js');

describe('POST /api/contact', () => {

  // contactMailer conserva el transporte entre solicitudes. Reutilizamos el mismo doble.
  const sendMail = vi.fn();
  const validForm = {
    name: 'Usuario de prueba',
    email: 'visitante@example.test',
    subject: 'Consulta',
    message: 'Mensaje de prueba'
  };
  let createTransport;

  beforeEach(() => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.test');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('SMTP_SECURE', 'false');
    vi.stubEnv('SMTP_USER', 'test@example.test');
    vi.stubEnv('SMTP_PASS', 'clave-ficticia');
    vi.stubEnv('CONTACT_TO_EMAIL', 'destino@example.test');
    vi.stubEnv('CONTACT_FROM_EMAIL', 'portfolio@example.test');
    sendMail.mockReset();
    createTransport = vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('API-007: rechaza un formulario vacío', async () => {
    const response = await request(app)
      .post('/api/contact')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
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
    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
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
    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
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
    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it.each([
    {email:'invalid'},
    {email:'a@example.test,b@example.test'},
    {name:'   '},
    {message:'x'.repeat(5001)},
    {subject:'hello\r\nInjected'},
    {message:{text:'bad'}},
    {extra:true}
  ])('rechaza datos inválidos sin SMTP: %j', async (patch)=>{
    const response=await request(app).post('/api/contact').send({...validForm,...patch});
    expect(response.status).toBe(422);
    expect(response.body.success).toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('API-012: entrega una consulta válida al transporte simulado', async () => {
    sendMail.mockResolvedValueOnce({ messageId: 'simulado' });
    const response = await request(app).post('/api/contact').send(validForm);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, message: 'Mensaje enviado correctamente.' });
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: 'portfolio@example.test',
      to: 'destino@example.test',
      replyTo: validForm.email,
      subject: '[Portfolio] Consulta',
      text: expect.stringContaining(validForm.message)
    }));
  });

  it('API-013: comunica el fallo sin exponer el error interno del transporte', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sendMail.mockRejectedValueOnce(new Error('Fallo SMTP simulado'));
    const response = await request(app).post('/api/contact').send(validForm);

    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'No se pudo enviar el mensaje en este momento. Intenta nuevamente.'
    });
  });
});
