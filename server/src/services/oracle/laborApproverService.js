const { Labor, connOracle } = require("../../db");

// Valores temporales para campos obligatorios; ajustar a los valores estándar de Maximo.
const VALORES_OBLIGATORIOS_LABOR = {
  rowstamp: "prueba",
  quantity: 1,
  payrate: 1,
  otscale: 1,
  reportedhrs: 1,
  ytdothrs: 1,
  ytdhrsrefused: 1,
  iscraft: "N",
  outside: "N",
  availfactor: 1,
  transemailelection: "prueba",
};

const guardarAprobadorEnLabor = async (usuario) => {
  const transaction = await connOracle.transaction();

  try {
    const laborcode = String(usuario.cedula).trim();
    const datosAprobador = {
      laborcode,
      pagepin: usuario.username,
      name: `${usuario.apellidos}, ${usuario.nombres}`.trim(),
      la3: "S",
      la13: Number(usuario.nivelAprobacion),
    };
    const laborExistente = await Labor.findByPk(laborcode, { transaction });

    const labor = laborExistente
      ? await laborExistente.update(datosAprobador, { transaction })
      : await Labor.create(
          { ...VALORES_OBLIGATORIOS_LABOR, ...datosAprobador },
          { transaction },
        );

    await transaction.commit();
    return labor;
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    throw error;
  }
};

module.exports = { guardarAprobadorEnLabor };
