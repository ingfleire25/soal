const { J001T_USUARIO } = require('../db');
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

    if (rol === 'Aprobador' && !nivelAprobacion) {
      return res.status(400).json({ statusCode: 400, statusText: 'Los aprobadores deben tener un nivel de aprobación asignado' });
    }

    await user.update({
      username,
      password,
      nombres,
      apellidos,
      cedula,
      telefono,
      correo: correo ? completarCorreo(correo) : undefined,
      gerencia,
      departamento,
      rol,
      activo,
      intentosFallidos: activo === true ? 0 : undefined,
      nivelAprobacion: rol === 'Aprobador' ? nivelAprobacion : null
    });
    res.status(200).json({ statusCode: 200, statusText: 'Usuario actualizado', result: user });
  } catch (error) {
    console.error('Error actualizar usuario', error);
    res.status(500).json({ statusCode: 500, statusText: 'Error interno', error: error.message });
  }
};