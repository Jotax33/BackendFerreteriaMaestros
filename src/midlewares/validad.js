import { esCorreoMaestros, DOMINIO_ADMIN } from '../utils/roles.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO_REGEX = /^[0-9]{8,15}$/;

function normalizar(req) {
  req.body = req.body ?? {};
  if (typeof req.body.email === 'string') req.body.email = req.body.email.trim().toLowerCase();
  if (typeof req.body.nombre === 'string') req.body.nombre = req.body.nombre.trim();
  if (typeof req.body.telefono === 'string') {
    req.body.telefono = req.body.telefono.trim();
    if (req.body.telefono === '') req.body.telefono = null;
  }
}

const errorTelefono = (t) =>
  t !== undefined && t !== null && !TELEFONO_REGEX.test(t)
    ? 'El teléfono debe tener solo dígitos (entre 8 y 15).'
    : null;

export const validarRegistro = (req, res, next) => {
  normalizar(req);
  const { nombre, email, password, telefono } = req.body;

  if (!nombre || typeof nombre !== 'string' || nombre.length < 3) {
    return res.status(400).json({ error: 'El nombre es obligatorio y debe tener al menos 3 caracteres.' });
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Debe proporcionar un correo electrónico válido.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'La contraseña es obligatoria y debe tener al menos 6 caracteres.' });
  }
  const eTel = errorTelefono(telefono);
  if (eTel) return res.status(400).json({ error: eTel });

  next();
};

// Registro público: nadie puede auto-registrarse con un correo del dominio de la empresa.
export const bloquearCorreoMaestros = (req, res, next) => {
  if (esCorreoMaestros(req.body.email)) {
    return res.status(400).json({
      error: `Los correos ${DOMINIO_ADMIN} los crea un administrador.`,
    });
  }
  next();
};

export const validarActualizacionUsuario = (req, res, next) => {
  normalizar(req);
  const { nombre, email, password, telefono } = req.body;

  if (nombre !== undefined && (typeof nombre !== 'string' || nombre.length < 3)) {
    return res.status(400).json({ error: 'El nombre debe tener al menos 3 caracteres.' });
  }
  if (email !== undefined && (typeof email !== 'string' || !EMAIL_REGEX.test(email))) {
    return res.status(400).json({ error: 'Formato de correo electrónico inválido.' });
  }
  if (password !== undefined && (typeof password !== 'string' || password.length < 6)) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }
  const eTel = errorTelefono(telefono);
  if (eTel) return res.status(400).json({ error: eTel });

  next();
};
