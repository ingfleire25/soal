const { Client } = require('ldapts');

const ldapUrl = new URL(
  process.env.LDAP_URL || 'ldaps://10.122.51.62:636',
);
if (ldapUrl.protocol !== 'ldaps:') {
  throw new Error('LDAP_URL debe usar LDAPS (ldaps://).');
}

const ldapUserDomain = process.env.LDAP_USER_DOMAIN || 'pdvsa.com';
const dnBase = process.env.LDAP_BASE_DN || 'DC=PDVSA,DC=com';
const ldapTlsServername =
  process.env.LDAP_TLS_SERVERNAME || ldapUrl.hostname;

const escaparFiltroLdap = (value) =>
  value.replace(/[\0()*\\]/g, (character) => {
    const escapes = {
      '\0': '\\00',
      '(': '\\28',
      ')': '\\29',
      '*': '\\2a',
      '\\': '\\5c',
    };
    return escapes[character];
  });

const validarCredencialesLdap = async (username, password) => {
  const userPrincipalName = `${username}@${ldapUserDomain}`;

  const client = new Client({
    url: ldapUrl.toString(),
    timeout: 10000,
    connectTimeout: 10000,
    strictDN: false,
    tlsOptions: {
      rejectUnauthorized: true,
      servername: ldapTlsServername
    }
  });

  try {
    await client.bind(userPrincipalName, password);

    const searchOptions = {
      scope: 'sub',
      filter: `(sAMAccountName=${escaparFiltroLdap(username)})`,
      derefAliases: 'never',
      attributes: ['cn', 'mail', 'sAMAccountName', 'displayName', 'memberOf'] // Traer campos específicos
    };
    
    const { searchEntries } = await client.search(dnBase, searchOptions);

    return {
      success: true,
      message: 'Conexión y autenticación exitosa a través del túnel.',
      user: searchEntries.length > 0 ? searchEntries[0] : null
    };
  } finally {
    await client.unbind().catch(() => {});
  }
};

/** Controlador de prueba para validar las credenciales directamente contra LDAP. */
const loginLdap = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Debe proporcionar el indicador de usuario (username) y la contraseña.'
    });
  }

  try {
    const result = await validarCredencialesLdap(username, password);
    return res.status(200).json(result);
  } catch (error) {
    console.error('Error LDAP:', error.message);
    
    // Devuelve el error.message para ver la causa real si vuelve a fallar
    return res.status(401).json({
      success: false,
      message: 'Error de autenticación o fallo de conexión LDAP',
      error: error.message 
    });
  }
};

module.exports = {
  loginLdap,
  validarCredencialesLdap
};