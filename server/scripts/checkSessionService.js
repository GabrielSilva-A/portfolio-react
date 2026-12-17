const assert = require('node:assert/strict');
const readline = require('node:readline');
const { Writable } = require('node:stream');
const { createSessionService } = require('../services/sessionService');
const { createService } = require('../services/authService');
const { createAuthClient, revokeProviderSession } = require('../services/supabaseAuth');
const { closeAuthPool } = require('../config/authDatabase');

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('INTERACTIVE_TERMINAL_REQUIRED');
  let muted = false;
  const output = new Writable({ write(chunk, encoding, callback) {
    if (!muted) process.stdout.write(chunk, encoding);
    callback();
  } });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const ask = prompt => new Promise(resolve => rl.question(prompt, resolve));
  const client = createAuthClient();
  let authenticated = false;
  const baseAuth = createService({ clientFactory: () => client });
  let remoteConfirmed = false;
  const service = createSessionService({ remoteLogout: async token => {
    await revokeProviderSession(token);
    remoteConfirmed = true;
  }, auth: { async authenticate(email, password) {
    const result = await baseAuth.authenticate(email, password);
    authenticated = true;
    return result;
  } } });
  let id;
  try {
    const email = await ask('Correo administrativo: ');
    process.stdout.write('Contrasena (oculta): ');
    muted = true;
    const password = await ask('');
    muted = false;
    process.stdout.write('\n');
    rl.close();
    const session = await service.login(email, password);
    id = session.id;
    assert.equal(session.userId, process.env.ADMIN_USER_ID.toLowerCase());
    console.log('OK: autenticacion real y sesion persistida');
    assert.deepEqual(await service.me(id), { userId: session.userId });
    console.log('OK: identidad validada con Supabase');
    await service.logout(id);
    await assert.rejects(service.me(id), { code: 'AUTH_REQUIRED' });
    await service.logout(id);
    console.log('OK: revocacion local e idempotencia');
    assert.equal(remoteConfirmed, true, 'Remote logout must succeed');
    console.log('OK: adaptador HTTP de revocacion remota');
  } finally {
    rl.close();
    try {
      if (id) await service.logout(id);
    } finally {
      if (authenticated && !remoteConfirmed) {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw new Error('PROVIDER_CLEANUP_FAILED');
        console.log('OK: limpieza remota alternativa de sesion de prueba');
      }
    }
  }
}
main().catch(() => {
  console.error('ERROR: SESSION_SERVICE_CHECK_FAILED');
  process.exitCode = 1;
}).finally(closeAuthPool);
