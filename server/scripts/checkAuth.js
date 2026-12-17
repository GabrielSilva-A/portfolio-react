const readline = require('node:readline');
const { Writable } = require('node:stream');
const { createAuthClient } = require('../services/supabaseAuth');
const { createService } = require('../services/authService');

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('INTERACTIVE_TERMINAL_REQUIRED');
  }
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    }
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const ask = (prompt) => new Promise(resolve => rl.question(prompt, resolve));
  rl.on('SIGINT', () => { rl.close(); process.stdout.write('\n'); process.exit(130); });
  let client;
  try {
    const email = await ask('Correo administrativo: ');
    process.stdout.write('Contrasena (oculta): ');
    muted = true;
    const password = await ask('');
    muted = false;
    process.stdout.write('\n');
    client = createAuthClient();
    const service = createService({ clientFactory: () => client });
    const result = await service.authenticate(email, password);
    if (result.userId !== process.env.ADMIN_USER_ID.toLowerCase()) throw new Error('IDENTITY_MISMATCH');
    console.log('OK: autenticacion real e identidad administrativa');
  } finally {
    rl.close();
    if (client) {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw new Error('AUTH_CLEANUP_FAILED');
      console.log('OK: cierre de sesion de prueba');
    }
  }
}
main().catch(error => {
  const safe = ['AUTH_REQUIRED', 'ACCESS_DENIED', 'AUTH_UNAVAILABLE', 'AUTH_CONFIGURATION'].includes(error.code) ? error.code : 'CHECK_AUTH_FAILED';
  console.error('ERROR:', safe);
  process.exitCode = 1;
});
