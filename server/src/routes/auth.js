const { Router } = require('express');
const {
  iniciarSesion,
  cerrarSesion,
  registrarActividad,
  obtenerSesiones,
  obtenerAuditoria,
} = require('../controllers/auth');
const exigirSesion = require('../middleware/requireSession');
const router = Router();

router.post('/login', iniciarSesion);
router.post('/logout', exigirSesion, cerrarSesion);
router.post('/activity', exigirSesion, registrarActividad);
router.get('/sesiones', exigirSesion, obtenerSesiones);
router.get('/auditoria', exigirSesion, obtenerAuditoria);

module.exports = router;
