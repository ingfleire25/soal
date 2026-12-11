# Proyecto de Solicitudes de Transporte Acuático

Este repositorio contiene una **API sencilla** construida con Node.js, Express y Sequelize que almacena solicitudes en una base de datos PostgreSQL, junto con un **frontend minimalista** en Vue 3 para crear nuevas solicitudes y visualizar un tablero con todas ellas.

## Estructura

- `server` – backend Express/Sequelize.
- `cliente/` – aplicación Vue 3 con Vite.

## Backend
 Crea un archivo .env con las siguientes variables de entorno:
#Entorno de ejecicion local
PORT=3001
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=localhost
DB_NAME=soaldb
DB_PORT=5432

crea una base de datos en postgres con el mismo nombre que DB_NAME.

1. Copiar `.env.example` a `.env` y configurar la conexión a la base de datos.
2. Instalar dependencias y ejecutar:
   ```bash
   cd server
   npm install
   npm run dev   # inicia en localhost:3001
   ```

Endpoints disponibles:

- `GET /api/solicitudes` – devuelve todas las solicitudes.
- `POST /api/solicitudes` – crea una nueva solicitud con el cuerpo JSON:
  ```json
  {
    "nombre": "Juan",
    "correo": "juan@ejemplo.com",
    "origen": "A",
    "destino": "B",
    "fechaViaje": "2026-03-05",
    "comentario": "opcional"
  }
  ```

## Frontend

1. Instalar dependencias y ejecutar:
   ```bash
   cd cliente
   npm install
   npm run dev   # abre en http://localhost:5173 por defecto
   ```
2. La aplicación ofrece dos vistas:
   - formulario para crear una solicitud.
   - tabla que muestra todas las solicitudes guardadas.

El inicio de sesión valida las credenciales en LDAP; PostgreSQL conserva los
usuarios habilitados, permisos y sesiones de la aplicación.

## Conexión LDAP y despliegue

El backend se conecta a LDAP por LDAPS. Puede configurarse en el entorno donde se
ejecuta Node:

- `LDAP_URL` (por defecto `ldaps://10.122.51.62:636`)
- `LDAP_USER_DOMAIN` (por defecto `pdvsa.com`, para construir el UPN)
- `LDAP_BASE_DN` (por defecto `DC=PDVSA,DC=com`)
- `LDAP_TLS_SERVERNAME` (nombre DNS que aparece en el certificado LDAPS; por
  defecto, el host de `LDAP_URL`)

Desde el propio servidor, ejecutar `cd server; npm run check:ldap` comprueba DNS,
TCP y TLS/certificado sin enviar usuario ni contraseña. Un ping exitoso no
confirma que el puerto 636 esté accesible. Después de que esta prueba pase, el
inicio de sesión real puede probarse con una cuenta autorizada y habilitada en
SOAL, mediante `POST /api/auth/login`.

El endpoint LDAP usado en el ejemplo PHP del servidor es `10.122.51.62:636`;
por eso el backend usa `ldaps://10.122.51.62:636` como destino predeterminado.
La validación de certificados permanece habilitada. Si el certificado no
contiene esa IP, configurar `LDAP_TLS_SERVERNAME` con el nombre DNS que figure
en el certificado y asegurar que Node confíe en la CA corporativa.

El frontend debe compilarse con `VITE_API_URL` apuntando a la URL de API que los
navegadores de los usuarios puedan alcanzar. No usar `localhost` en un build
publicado: en el navegador de cada usuario, `localhost` es su propia máquina.
Si el servidor publica el frontend y la API bajo el mismo origen, se debe
configurar la ruta pública correspondiente según el proxy del servidor.

