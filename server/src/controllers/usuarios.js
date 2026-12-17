const { J001T_USUARIO, Labor } = require('../db');
const { completarCorreo } = require('../utils/correo');
const { guardarAprobadorEnLabor } = require('../services/oracle/laborApproverService');

exports.search = async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const where = search
      ? {
          [require('sequelize').Op.or]: [
            { username: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { nombres: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { apellidos: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { cedula: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { correo: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { gerencia: { [require('sequelize').Op.iLike]: `%${search}%` } },
            { departamento: { [require('sequelize').Op.iLike]: `%${search}%` } }
          ]
        }
      : {};

    const users = await J001T_USUARIO.findAll({ where, order: [['createdAt', 'DESC']] });
    res.status(200).json({ statusCode: 200, statusText: 'OK', result: users });
  } catch (error) {
    console.error('Error buscar usuarios', error);
    res.status(500).json({ statusCode: 500, statusText: 'Error interno', error: error.message });
  }
};

exports.getById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await J001T_USUARIO.findByPk(id);
    if (!user) return res.status(404).json({ statusCode: 404, statusText: 'Usuario no encontrado' });

    res.status(200).json({ statusCode: 200, statusText: 'OK', result: user });
  } catch (error) {
    console.error('Error get usuario', error);
    res.status(500).json({ statusCode: 500, statusText: 'Error interno', error: error.message });
  }
};

exports.create = async (req, res) => {
  try {
    const { username, password, nombres, apellidos, cedula, telefono, correo, gerencia, departamento, rol, nivelAprobacion } = req.body;

    if (!username || !password || !nombres || !apellidos || !cedula || !rol) {
      return res.status(400).json({ statusCode: 400, statusText: 'Faltan datos obligatorios' });
    }

    if (rol === 'Aprobador' && !nivelAprobacion) {
      return res.status(400).json({ statusCode: 400, statusText: 'Los aprobadores deben tener un nivel de aprobación asignado' });
    }

    if (['Solicitante', 'Aprobador'].includes(rol) && !String(gerencia || '').trim()) {
      return res.status(400).json({ statusCode: 400, statusText: 'La gerencia es obligatoria para solicitantes y aprobadores' });
    }

    const existing = await J001T_USUARIO.findOne({ where: { username } });
    if (existing) {
      return res.status(409).json({ statusCode: 409, statusText: 'Usuario ya existe' });
    }

    const newUser = await J001T_USUARIO.create({
      username,
      password,
      nombres,
      apellidos,
      cedula,
      telefono,
      correo: completarCorreo(correo || username),
      gerencia,
      departamento,
      rol,
      nivelAprobacion: rol === 'Aprobador' ? nivelAprobacion : null
    });

    if (rol === 'Aprobador') {
      try {
        await guardarAprobadorEnLabor(newUser);
      } catch (error) {
        console.error('Error registrando aprobador en Oracle', error);
        try {
          await newUser.destroy();
        } catch (rollbackError) {
          console.error('Error revirtiendo usuario tras fallo de Oracle', rollbackError);
          return res.status(500).json({
            statusCode: 500,
            statusText: 'Falló Oracle y no se pudo revertir el usuario creado',
            error: rollbackError.message
          });
        }

        return res.status(500).json({
          statusCode: 500,
          statusText: 'No se pudo registrar el aprobador en Oracle; se revirtió la creación del usuario',
          error: error.message
        });
      }
    }

    res.status(201).json({ statusCode: 201, statusText: 'Usuario creado', result: newUser });
  } catch (error) {
    console.error('Error crear usuario', error);
    res.status(500).json({ statusCode: 500, statusText: 'Error interno', error: error.message });
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { username, password, nombres, apellidos, cedula, telefono, correo, gerencia, departamento, rol, activo, nivelAprobacion } = req.body;

    const user = await J001T_USUARIO.findByPk(id);
    if (!user) return res.status(404).json({ statusCode: 404, statusText: 'Usuario no encontrado' });

    if (username && username !== user.username) {
      const clash = await J001T_USUARIO.findOne({ where: { username } });
      if (clash) return res.status(409).json({ statusCode: 409, statusText: 'Username en uso' });
    }

    const rolFinal = rol || user.rol;
    const gerenciaFinal = gerencia !== undefined ? gerencia : user.gerencia;
    const nivelAprobacionFinal =
      nivelAprobacion !== undefined ? nivelAprobacion : user.nivelAprobacion;

    if (rolFinal === 'Aprobador' && !nivelAprobacionFinal) {
      return res.status(400).json({ statusCode: 400, statusText: 'Los aprobadores deben tener un nivel de aprobación asignado' });
    }

    if (['Solicitante', 'Aprobador'].includes(rolFinal) && !String(gerenciaFinal || '').trim()) {
      return res.status(400).json({ statusCode: 400, statusText: 'La gerencia es obligatoria para solicitantes y aprobadores' });
    }

    const rolAnterior = user.rol;
    const cedulaAnterior = user.cedula;

    await user.update({
      username: username !== undefined ? username : user.username,
      password: password !== undefined ? password : user.password,
      nombres: nombres !== undefined ? nombres : user.nombres,
      apellidos: apellidos !== undefined ? apellidos : user.apellidos,
      cedula: cedula !== undefined ? cedula : user.cedula,
      telefono: telefono !== undefined ? telefono : user.telefono,
      correo: correo ? completarCorreo(correo) : user.correo,
      gerencia: gerenciaFinal,
      departamento: departamento !== undefined ? departamento : user.departamento,
      rol: rolFinal,
      activo,
      intentosFallidos: activo === true ? 0 : undefined,
      nivelAprobacion: rolFinal === 'Aprobador' ? nivelAprobacionFinal : null
    });

    if (rolFinal === 'Aprobador') {
      try {
        await guardarAprobadorEnLabor(user);
        if (String(user.cedula) !== String(cedulaAnterior)) {
          const laborAnterior = await Labor.findByPk(cedulaAnterior);
          if (laborAnterior) await laborAnterior.update({ la3: 'N' });
        }
      } catch (error) {
        console.error('Error actualizando aprobador en Oracle', error);
        return res.status(500).json({
          statusCode: 500,
          statusText: 'El usuario fue actualizado, pero no pudo sincronizarse con Oracle',
          error: error.message
        });
      }
    } else if (rolAnterior === 'Aprobador') {
      try {
        const laborAnterior = await Labor.findByPk(cedulaAnterior);
        if (laborAnterior) await laborAnterior.update({ la3: 'N' });
      } catch (error) {
        console.error('Error desactivando aprobador en Oracle', error);
      }
    }
    res.status(200).json({ statusCode: 200, statusText: 'Usuario actualizado', result: user });
  } catch (error) {
    console.error('Error actualizar usuario', error);
    res.status(500).json({ statusCode: 500, statusText: 'Error interno', error: error.message });
  }
};