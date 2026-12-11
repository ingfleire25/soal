require('dotenv').config();

const tls = require('tls');

const ldapUrl = new URL(
  process.env.LDAP_URL || 'ldaps://10.122.51.62:636',
);
if (ldapUrl.protocol !== 'ldaps:') {
  console.error('LDAP_URL debe usar LDAPS (ldaps://).');
  process.exit(1);
}

const host = ldapUrl.hostname;
const port = Number(ldapUrl.port || 636);
const servername = process.env.LDAP_TLS_SERVERNAME || host;
const socket = tls.connect({
  host,
  port,
  servername,
  rejectUnauthorized: true,
});

let finished = false;
const fail = (error) => {
  if (finished) return;
  finished = true;
  console.error(`LDAPS falló (${error.code || 'ERROR'}): ${error.message}`);
  socket.destroy();
  process.exitCode = 1;
};

socket.setTimeout(10000, () => {
  const error = new Error('tiempo de espera agotado (10 s)');
  error.code = 'ETIMEDOUT';
  fail(error);
});

socket.on('connect', () => {
  console.log(`TCP OK: ${host}:${port}`);
});

socket.on('secureConnect', () => {
  if (finished) return;
  finished = true;
  console.log(
    `TLS OK: certificado válido para ${servername}; no se enviaron credenciales.`,
  );
  socket.end();
});

socket.on('error', fail);
