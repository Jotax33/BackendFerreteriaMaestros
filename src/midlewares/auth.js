import pool from '../config/db.js';
import { verificarJwt } from '../config/jwt.js';

// Verifica el JWT y vuelve a leer al usuario desde la BD en cada petición:
// si lo desactivan, lo eliminan o le cambian el rol, el cambio rige de inmediato
// (no se confía en el rol que viaja dentro del token).
export const verificarToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
  }

  let decoded;
  try {
    decoded = verificarJwt(authHeader.slice(7).trim());
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }

  const id = Number(decoded.sub);
  if (!Number.isInteger(id)) {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.email, u.telefono, u.activo, u.creado_en, u.rol_id, r.nombre AS rol
     FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE u.id = $1`, [id]);
  const usuario = rows[0];

  if (!usuario || !usuario.activo) {
    return res.status(401).json({ error: 'Cuenta no disponible.' });
  }

  req.user = usuario;
  next();
};

export const requiereRol = (...rolesPermitidos) => (req, res, next) => {
  if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
    return res.status(403).json({
      error: 'Acceso prohibido. No tienes permisos suficientes para realizar esta acción.',
    });
  }
  next();
};

export const requiereAdmin = requiereRol('Administrador');

export const validarIdParam = (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'El ID de usuario debe ser numérico.' });
  }
  next();
};

export const verificarPropietarioOAdmin = (req, res, next) => {
  const idSolicitado = Number(req.params.id);
  if (req.user.rol === 'Administrador' || req.user.id === idSolicitado) return next();
  return res.status(403).json({
    error: 'Acceso prohibido. No puedes consultar ni modificar el perfil de otro usuario.',
  });
};
