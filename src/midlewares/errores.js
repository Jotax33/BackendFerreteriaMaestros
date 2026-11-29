import { AppError } from '../utils/appError.js';

export function manejarErrores(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, detalles: err.details });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido en el cuerpo de la petición.' });
  if (err.code === '23505') return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
  if (err.code === '23514') return res.status(400).json({ error: 'Los datos no cumplen las reglas de la base (ej.: un administrador debe usar correo @maestros.cl).' });
  if (err.code === '23503') return res.status(409).json({ error: 'La operación afecta registros relacionados' });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
}
