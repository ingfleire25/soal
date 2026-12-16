module.exports = {
  apps: [
    {
      name: 'soal-api',
      script: 'index.js',
      node_args: '--use-system-ca',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        LD_LIBRARY_PATH: '/opt/nodes_apps/oracleInstal/instantclient_11_2',
	NODE_EXTRA_CA_CERTS: '/opt/nodes_apps/soal/server/certs/occdcr01-ca.pem'
      }
    }
  ]
};
