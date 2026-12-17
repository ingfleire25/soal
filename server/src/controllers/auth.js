const crypto = require("crypto");
const { InvalidCredentialsError } = require("ldapts");
const { Op, QueryTypes } = require("sequelize");
const { J001T_USUARIO, C005T_USUARIO_SESION, conn } = require("../db");
const { validarCredencialesLdap } = require("./ldapPrueba");
const exigirSesion = require("../middleware/requireSession");
const MAX_INTENTOS_FALLIDOS = 3;

// En el tercer fallo se bloquean nuevos inicios; una sesión ya autenticada conserva su vigencia.
async function registrarIntentoFallido(userId, req) {
  return conn.transaction(async (transaction) => {
    const user = await J001T_USUARIO.findByPk(userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!user || !user.activo) return { locked: !user?.activo };

    const failedAttempts = Number(user.intentosFallidos || 0) + 1;
    if (failedAttempts < MAX_INTENTOS_FALLIDOS) {
      await user.update({ intentosFallidos: failedAttempts }, { transaction });
      await exigirSesion.registrarEvento({
        userId,
        type: "LOGIN_FAILED",
        req,
        transaction,
      });
      return {
        locked: false,
        intentosRestantes: MAX_INTENTOS_FALLIDOS - failedAttempts,
      };
    }

    const activeSession = await C005T_USUARIO_SESION.findOne({
      where: { usuarioId: userId, endedAt: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    // Mantener vigente la sesión actual evita que intentos desde otro equipo expulsen al usuario.
    await user.update(
      {
        activo: activeSession ? user.activo : false,
        intentosFallidos: MAX_INTENTOS_FALLIDOS,
      },
      { transaction },
    );
    await exigirSesion.registrarEvento({
      userId,
      sessionId: activeSession?.id || null,
      type: "ACCOUNT_LOCKED",
      req,
      transaction,
    });
    return { locked: true, intentosRestantes: 0 };
  });
}

// Serializa los inicios por usuario: vence sesiones inactivas, rechaza otra sesión vigente y registra la nueva.
async function crearSesion(userId, req) {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();

  const result = await conn.transaction(async (transaction) => {
    const user = await J001T_USUARIO.findByPk(userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!user || !user.activo) return { locked: true };

    const expiredSessions = await C005T_USUARIO_SESION.findAll({
      where: { usuarioId: userId, endedAt: null, expiresAt: { [Op.lte]: now } },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    // Una sesión cuyo plazo ya venció se cierra antes de revisar si el usuario sigue conectado.
    for (const expiredSession of expiredSessions) {
      await expiredSession.update(
        { endedAt: now, endReason: "expired" },
        { transaction },
      );
      await exigirSesion.registrarEvento({
        userId,
        sessionId: expiredSession.id,
        type: "SESSION_EXPIRED",
        req,
        transaction,
      });
    }

    const activeSession = await C005T_USUARIO_SESION.findOne({
      where: { usuarioId: userId, endedAt: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (activeSession) {
      // Incluso credenciales correctas no abren una sesión paralela: el intento se cuenta y audita.
      const failedAttempts = Math.min(
        Number(user.intentosFallidos || 0) + 1,
        MAX_INTENTOS_FALLIDOS,
      );
      await user.update({ intentosFallidos: failedAttempts }, { transaction });
      await exigirSesion.registrarEvento({
        userId,
        sessionId: activeSession.id,
        type: "DUPLICATE_LOGIN",
        req,
        transaction,
      });
      return {
        duplicate: true,
        locked: failedAttempts >= MAX_INTENTOS_FALLIDOS,
        intentosRestantes: Math.max(0, MAX_INTENTOS_FALLIDOS - failedAttempts),
      };
    }

    // Se guarda el hash del token, no el token utilizable; IP y navegador identifican el origen de la sesión.
    const session = await C005T_USUARIO_SESION.create(
      {
        usuarioId: userId,
        tokenHash: exigirSesion.generarHuellaToken(token),
        ipAddress: req.ip,
        userAgent: req.get("user-agent") || null,
        startedAt: now,
        lastActivityAt: now,
        expiresAt: new Date(
          now.getTime() + exigirSesion.TIEMPO_INACTIVIDAD_MAXIMO_MS,
        ),
      },
      { transaction },
    );
    // Un acceso correcto sin otra sesión activa limpia los fallos acumulados.
    await user.update({ intentosFallidos: 0 }, { transaction });
    await exigirSesion.registrarEvento({
      userId,
      sessionId: session.id,
      type: "LOGIN",
      req,
      transaction,
    });
    return { session };
  });

  return { ...result, token: result.session ? token : null };
}

exports.iniciarSesion = async (req, res) => {
  const username =
    typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res
      .status(400)
      .json({ statusCode: 400, statusText: "Faltan datos de usuario" });
  }

  try {
    // Postgres determina si la cuenta existe, está habilitada y qué permisos tiene.
    const user = await J001T_USUARIO.findOne({
      where: { username },
      attributes: { exclude: ["password"] },
    });
    if (!user) {
      return res.status(403).json({
        statusCode: 403,
        statusText: "Usuario o contraseña vencido o sin acceso.",
      });
    }

    if (!user.activo) {
      const bloqueadoPorIntentos =
        Number(user.intentosFallidos || 0) >= MAX_INTENTOS_FALLIDOS;
      return res.status(403).json({
        statusCode: 403,
        statusText: bloqueadoPorIntentos
          ? "Usuario bloqueado por alcanzar 3 intentos fallidos. Contacte al administrador."
          : "Usuario o contraseña vencido o sin acceso.",
      });
    }

    if (Number(user.intentosFallidos || 0) >= MAX_INTENTOS_FALLIDOS) {
      return res.status(423).json({
        statusCode: 423,
        statusText:
          "Inicio bloqueado por alcanzar 3 intentos fallidos. Contacte al administrador para reactivar el acceso.",
      });
    }

    try {
      const ldapResult = await validarCredencialesLdap(username, password);
      if (!ldapResult.success) {
        const intento = await registrarIntentoFallido(user.id, req);
        return res.status(intento.locked ? 423 : 401).json({
          statusCode: intento.locked ? 423 : 401,
          statusText: intento.locked
            ? "Usuario bloqueado por alcanzar 3 intentos fallidos. Contacte al administrador."
            : `Usuario o contraseña incorrectos. Intentos restantes: ${intento.intentosRestantes}.`,
        });
      }
    } catch (error) {
      if (
        error instanceof InvalidCredentialsError ||
        error?.name === "InvalidCredentialsError"
      ) {
        const intento = await registrarIntentoFallido(user.id, req);
        return res.status(intento.locked ? 423 : 401).json({
          statusCode: intento.locked ? 423 : 401,
          statusText: intento.locked
            ? "Usuario bloqueado por alcanzar 3 intentos fallidos. Contacte al administrador."
            : `Usuario o contraseña incorrectos. Intentos restantes: ${intento.intentosRestantes}.`,
        });
      }
      // Una caída de LDAP no es un fallo de clave y no debe acercar al usuario al bloqueo.
      console.error("Error de autenticación LDAP:", error.message);
      return res.status(503).json({
        statusCode: 503,
        statusText:
          "No fue posible validar las credenciales en este momento.",
      });
    }

    // La validación de clave correcta no basta: crearSesion impone una sesión activa por usuario.
    const sessionResult = await crearSesion(user.id, req);
    if (sessionResult.duplicate) {
      return res.status(sessionResult.locked ? 423 : 409).json({
        statusCode: sessionResult.locked ? 423 : 409,
        statusText: sessionResult.locked
          ? "Intento de sesión simultánea bloqueado por seguridad. Contacte al administrador para reactivar el acceso."
          : `El usuario ya tiene una sesión activa. No se permiten sesiones simultáneas. Intentos restantes antes del bloqueo: ${sessionResult.intentosRestantes}.`,
      });
    }
    if (sessionResult.locked) {
      return res.status(423).json({
        statusCode: 423,
        statusText:
          "Usuario bloqueado por alcanzar 3 intentos fallidos. Contacte al administrador.",
      });
    }

    if (!user.activo) {
      return res.status(403).json({
        statusCode: 403,
        statusText: "Usuario o contraseña vencido o sin acceso.",
      });
    }

    const responseUser = {
      id: user.id,
      username: user.username,
      nombres: user.nombres,
      apellidos: user.apellidos,
      cedula: user.cedula,
      correo: user.correo,
      telefono: user.telefono,
      gerencia: user.gerencia,
      departamento: user.departamento,
      rol: user.rol,
      roles: [user.rol],
    };

    return res.status(200).json({
      statusCode: 200,
      statusText: "OK",
      result: { user: responseUser, token: sessionResult.token },
    });
  } catch (error) {
    console.error("Error al iniciar sesión:", error);
    return res.status(500).json({
      statusCode: 500,
      statusText: "Error interno",
      error: error.message,
    });
  }
};

exports.cerrarSesion = async (req, res) => {
  try {
    if (!req.authSession) {
      return res
        .status(401)
        .json({ statusCode: 401, statusText: "Sesión no válida o vencida." });
    }

    // El middleware ya validó el token; aquí se marca la hora y causa de cierre en la tabla.
    await exigirSesion.finalizarSesion(req.authSession, req, "logout");
    return res
      .status(200)
      .json({ statusCode: 200, statusText: "Sesión cerrada." });
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
    return res.status(500).json({
      statusCode: 500,
      statusText: "No fue posible cerrar la sesión.",
    });
  }
};

// La petición autenticada renueva el vencimiento por inactividad en el middleware.
exports.registrarActividad = (req, res) => res.status(204).end();

exports.obtenerSesiones = async (req, res) => {
  if (req.authUser?.rol !== "Administrador") {
    return res.status(403).json({
      statusCode: 403,
      statusText: "Acceso reservado para administradores.",
    });
  }

  const paginaSolicitada = Number.parseInt(req.query.pagina, 10) || 1;
  const pagina = Math.max(1, paginaSolicitada);
  const limite = 50;
  const desplazamiento = (pagina - 1) * limite;
  const filtros = [];
  const replacements = {};

  if (req.query.q) {
    filtros.push(`(
      u."username" ILIKE :busqueda OR
      u."nombres" ILIKE :busqueda OR
      u."apellidos" ILIKE :busqueda OR
      s."ip_address" ILIKE :busqueda OR
      s."user_agent" ILIKE :busqueda
    )`);
    replacements.busqueda = `%${String(req.query.q).trim()}%`;
  }

  if (req.query.estado === "Activa") {
    filtros.push('s."ended_at" IS NULL AND s."expires_at" > NOW()');
  } else if (req.query.estado === "Vencida") {
    filtros.push('s."ended_at" IS NULL AND s."expires_at" <= NOW()');
  } else if (req.query.estado === "Cerrada") {
    filtros.push('s."ended_at" IS NOT NULL');
  }

  for (const campo of ["desde", "hasta"]) {
    const valor = req.query[campo];
    if (!valor) continue;
    const fechaValida =
      /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
      !Number.isNaN(Date.parse(`${valor}T00:00:00Z`));
    if (!fechaValida) {
      return res
        .status(400)
        .json({
          statusCode: 400,
          statusText: `El filtro ${campo} no es una fecha válida.`,
        });
    }
    replacements[campo] = valor;
    filtros.push(
      campo === "desde"
        ? 's."started_at" >= CAST(:desde AS DATE)'
        : "s.\"started_at\" < CAST(:hasta AS DATE) + INTERVAL '1 day'",
    );
  }

  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";

  try {
    // No se consulta token_hash: la vista administrativa solo requiere metadatos de la sesión.
    const sesiones = await conn.query(
      `
      SELECT
        s."id",
        s."usuario_id" AS "usuarioId",
        u."username" AS "indicador",
        concat_ws(' ', nullif(trim(u."nombres"), ''), nullif(trim(u."apellidos"), '')) AS "nombreUsuario",
        s."ip_address" AS "ipAddress",
        s."user_agent" AS "userAgent",
        s."started_at" AS "startedAt",
        s."last_activity_at" AS "lastActivityAt",
        s."expires_at" AS "expiresAt",
        s."ended_at" AS "endedAt",
        s."end_reason" AS "endReason"
      FROM "soal"."C005T_USUARIO_SESION" s
      INNER JOIN "soal"."J001T_USUARIO" u ON u."id" = s."usuario_id"
      ${where}
      ORDER BY s."started_at" DESC, s."id" DESC
      LIMIT :limite OFFSET :desplazamiento
    `,
      {
        replacements: { ...replacements, limite, desplazamiento },
        type: QueryTypes.SELECT,
      },
    );
    const [conteo] = await conn.query(
      `SELECT COUNT(*)::INTEGER AS total
       FROM "soal"."C005T_USUARIO_SESION" s
       INNER JOIN "soal"."J001T_USUARIO" u ON u."id" = s."usuario_id"
       ${where}`,
      { replacements, type: QueryTypes.SELECT },
    );
    const total = Number(conteo?.total || 0);

    return res.status(200).json({
      statusCode: 200,
      statusText: "OK",
      result: {
        sesiones,
        total,
        pagina,
        totalPaginas: Math.ceil(total / limite),
      },
    });
  } catch (error) {
    console.error("Error al consultar sesiones:", error);
    return res.status(500).json({
      statusCode: 500,
      statusText: "No fue posible consultar las sesiones.",
    });
  }
};

exports.obtenerAuditoria = async (req, res) => {
  if (req.authUser?.rol !== "Administrador") {
    return res.status(403).json({
      statusCode: 403,
      statusText: "Acceso reservado para administradores.",
    });
  }

  const pagina = Math.max(1, Number.parseInt(req.query.pagina, 10) || 1);
  const limite = 50;
  const desplazamiento = (pagina - 1) * limite;
  const filtros = [];
  const replacements = {};
  const accion = String(req.query.accion || "");
  filtros.push(`NOT (
    e."tipo" = 'REQUEST' AND
    (e."ruta" LIKE '/api/auth/activity%' OR e."ruta" LIKE '/api/auth/auditoria%')
  )`);

  if (!["", "solicitudes", "usuarios", "sesiones", "otras"].includes(accion)) {
    return res.status(400).json({
      statusCode: 400,
      statusText: "El filtro de acción no es válido.",
    });
  }

  if (req.query.q) {
    filtros.push(`(
      u."username" ILIKE :busqueda OR
      u."nombres" ILIKE :busqueda OR
      u."apellidos" ILIKE :busqueda OR
      e."ip_address" ILIKE :busqueda OR
      e."ruta" ILIKE :busqueda OR
      e."metodo" ILIKE :busqueda OR
      e."tipo" ILIKE :busqueda OR
      s."user_agent" ILIKE :busqueda
    )`);
    replacements.busqueda = `%${String(req.query.q).trim()}%`;
  }

  const filtrosPorAccion = {
    solicitudes: `(e."tipo" LIKE 'SOLICITUD_%' OR e."ruta" LIKE '/api/solicitudes%')`,
    usuarios: `(e."tipo" LIKE 'USER_%' OR e."tipo" LIKE 'PASSWORD_%' OR e."ruta" LIKE '/api/usuarios%')`,
    sesiones: `(e."tipo" IN ('LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'DUPLICATE_LOGIN', 'SESSION_EXPIRED', 'ACCOUNT_LOCKED') OR e."ruta" LIKE '/api/auth/%')`,
    otras: `(
      e."tipo" NOT LIKE 'SOLICITUD_%' AND
      e."tipo" NOT LIKE 'USER_%' AND
      e."tipo" NOT LIKE 'PASSWORD_%' AND
      e."tipo" NOT IN ('LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'DUPLICATE_LOGIN', 'SESSION_EXPIRED', 'ACCOUNT_LOCKED') AND
      e."ruta" NOT LIKE '/api/solicitudes%' AND
      e."ruta" NOT LIKE '/api/usuarios%' AND
      e."ruta" NOT LIKE '/api/auth/%'
    )`,
  };
  if (accion) filtros.push(filtrosPorAccion[accion]);

  for (const campo of ["desde", "hasta"]) {
    const valor = req.query[campo];
    if (!valor) continue;
    const fechaValida =
      /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
      !Number.isNaN(Date.parse(`${valor}T00:00:00Z`));
    if (!fechaValida) {
      return res.status(400).json({
        statusCode: 400,
        statusText: `El filtro ${campo} no es una fecha válida.`,
      });
    }
    replacements[campo] = valor;
    filtros.push(
      campo === "desde"
        ? 'e."ocurrido_en" >= CAST(:desde AS DATE)'
        : 'e."ocurrido_en" < CAST(:hasta AS DATE) + INTERVAL \'1 day\'',
    );
  }

  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";
  const accionSql = `CASE
    WHEN e."tipo" = 'LOGIN' THEN 'Inicio de sesión'
    WHEN e."tipo" = 'LOGOUT' THEN 'Cierre de sesión'
    WHEN e."tipo" = 'LOGIN_FAILED' THEN 'Intento de inicio de sesión fallido'
    WHEN e."tipo" = 'DUPLICATE_LOGIN' THEN 'Intento de sesión duplicada'
    WHEN e."tipo" = 'SESSION_EXPIRED' THEN 'Sesión vencida'
    WHEN e."tipo" = 'ACCOUNT_LOCKED' THEN 'Cuenta bloqueada'
    WHEN e."tipo" = 'SOLICITUD_CREATED' THEN 'Creó solicitud'
    WHEN e."tipo" = 'SOLICITUD_CREATED_FAILED' THEN 'Falló al crear solicitud'
    WHEN e."tipo" = 'SOLICITUD_UPDATED' THEN 'Editó solicitud'
    WHEN e."tipo" = 'SOLICITUD_UPDATED_FAILED' THEN 'Falló al editar solicitud'
    WHEN e."tipo" = 'SOLICITUD_APPROVED' THEN 'Aprobó solicitud'
    WHEN e."tipo" = 'SOLICITUD_APPROVED_FAILED' THEN 'Falló al aprobar solicitud'
    WHEN e."tipo" = 'SOLICITUD_REJECTED' THEN 'Rechazó solicitud'
    WHEN e."tipo" = 'SOLICITUD_REJECTED_FAILED' THEN 'Falló al rechazar solicitud'
    WHEN e."tipo" = 'SOLICITUD_STATE_CHANGED' THEN 'Cambió estado de solicitud'
    WHEN e."tipo" = 'SOLICITUD_STATE_CHANGED_FAILED' THEN 'Falló al cambiar estado de solicitud'
    WHEN e."tipo" = 'USER_CREATED' THEN 'Creó usuario'
    WHEN e."tipo" = 'USER_CREATED_FAILED' THEN 'Falló al crear usuario'
    WHEN e."tipo" = 'USER_UPDATED' THEN 'Editó usuario'
    WHEN e."tipo" = 'USER_UPDATED_FAILED' THEN 'Falló al editar usuario'
    WHEN e."tipo" = 'PASSWORD_CHANGED' THEN 'Cambió contraseña'
    WHEN e."tipo" = 'PASSWORD_CHANGED_FAILED' THEN 'Falló al cambiar contraseña'
    WHEN e."tipo" = 'EVALUATION_CREATED' THEN 'Creó evaluación'
    WHEN e."tipo" = 'EVALUATION_CREATED_FAILED' THEN 'Falló al crear evaluación'
    WHEN e."tipo" = 'REQUEST' AND e."metodo" = 'POST' THEN 'Creó registro'
    WHEN e."tipo" = 'REQUEST' AND e."metodo" = 'PUT' THEN 'Actualizó registro'
    WHEN e."tipo" = 'REQUEST' AND e."metodo" = 'PATCH' THEN 'Modificó registro'
    WHEN e."tipo" = 'REQUEST' AND e."metodo" = 'DELETE' THEN 'Eliminó registro'
    WHEN e."tipo" = 'REQUEST' AND e."metodo" = 'GET' THEN 'Consultó información'
    ELSE e."tipo"
  END`;

  try {
    const eventos = await conn.query(
      `
      SELECT
        e."id",
        u."username" AS "indicador",
        concat_ws(' ', nullif(trim(u."nombres"), ''), nullif(trim(u."apellidos"), '')) AS "nombreUsuario",
        e."ocurrido_en" AS "fecha",
        ${accionSql} AS "accion",
        e."metodo" AS "metodo",
        e."ruta" AS "ruta",
        COALESCE(e."ip_address", s."ip_address") AS "ipAddress",
        s."started_at" AS "fechaConexion",
        s."ended_at" AS "fechaDesconexion",
        s."user_agent" AS "userAgent"
      FROM "soal"."C006T_USUARIO_SESION_EVENTO" e
      LEFT JOIN "soal"."J001T_USUARIO" u ON u."id" = e."usuario_id"
      LEFT JOIN "soal"."C005T_USUARIO_SESION" s ON s."id" = e."sesion_id"
      ${where}
      ORDER BY e."ocurrido_en" DESC, e."id" DESC
      LIMIT :limite OFFSET :desplazamiento
    `,
      {
        replacements: { ...replacements, limite, desplazamiento },
        type: QueryTypes.SELECT,
      },
    );
    const [conteo] = await conn.query(
      `
      SELECT COUNT(*)::INTEGER AS total
      FROM "soal"."C006T_USUARIO_SESION_EVENTO" e
      LEFT JOIN "soal"."J001T_USUARIO" u ON u."id" = e."usuario_id"
      LEFT JOIN "soal"."C005T_USUARIO_SESION" s ON s."id" = e."sesion_id"
      ${where}
    `,
      { replacements, type: QueryTypes.SELECT },
    );
    const total = Number(conteo?.total || 0);

    return res.status(200).json({
      statusCode: 200,
      statusText: "OK",
      result: {
        eventos,
        total,
        pagina,
        totalPaginas: Math.ceil(total / limite),
      },
    });
  } catch (error) {
    console.error("Error al consultar auditoría:", error);
    return res.status(500).json({
      statusCode: 500,
      statusText: "No fue posible consultar la auditoría.",
    });
  }
};
