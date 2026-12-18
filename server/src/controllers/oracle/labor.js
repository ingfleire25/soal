const { Labor, J001T_USUARIO } = require('../../db');
const { Op } = require('sequelize');


const getActiveLabor = async (req, res) => {
  try {
    const laborers = await Labor.findAll({
      where: { la2: 'S' },
      // Trae todos los campos como pediste
    });
    res.json(laborers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * Obtiene registros de LABOR filtrados por estado, tipo y existencia de PIN
 * SQL equivalente: SELECT Name, Pagepin, La13 FROM LABOR 
 * WHERE LA3='S' AND La13 IN ('1','2','3') AND Pagepin IS NOT NULL
 */
const getFilteredLabor = async (req, res) => {
    try {
        const { nivel, name } = req.query;
        const gerenciaSolicitante = String(req.authUser?.gerencia || '').trim();
        if (!gerenciaSolicitante) {
            return res.status(200).json([]);
        }

        const nivelSolicitud = String(nivel || '').trim();
        if (!['1', '2', '3'].includes(nivelSolicitud)) {
            return res.status(400).json({
                message: 'Nivel de aprobación inválido'
            });
        }

        const nivelesPermitidos =
            nivelSolicitud === '1' ? ['1'] :
            nivelSolicitud === '2' ? ['1', '2'] :
            ['1', '2', '3'];

        const whereAprobadores = {
            rol: 'Aprobador',
            activo: true,
            gerencia: { [Op.iLike]: gerenciaSolicitante },
            nivelAprobacion: { [Op.in]: nivelesPermitidos }
        };

        if (name && name.trim().length > 0) {
            whereAprobadores[Op.or] = [
                { nombres: { [Op.iLike]: `%${name.trim()}%` } },
                { apellidos: { [Op.iLike]: `%${name.trim()}%` } },
                { username: { [Op.iLike]: `%${name.trim()}%` } }
            ];
        }

        const aprobadores = await J001T_USUARIO.findAll({
            attributes: ['nombres', 'apellidos', 'username', 'cedula', 'nivelAprobacion'],
            where: whereAprobadores,
            order: [['nivelAprobacion', 'ASC'], ['apellidos', 'ASC'], ['nombres', 'ASC']]
        });

        const results = aprobadores.map((aprobador) => ({
            name: `${aprobador.apellidos}, ${aprobador.nombres}`.trim(),
            pagepin: aprobador.username,
            laborcode: aprobador.cedula,
            la13: Number(aprobador.nivelAprobacion)
        }));

        return res.status(200).json(results);

    } catch (error) {
        console.error("Error al consultar la tabla LABOR:", error);
        return res.status(500).json({
            message: "Error al obtener datos de mano de obra",
            error: error.message
        });
    }
};

module.exports = { getActiveLabor,
  getFilteredLabor
 };