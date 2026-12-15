import express from 'express';
import rateLimit from 'express-rate-limit';
import pool from '../config/db.js';
import { verificarToken, requiereAdmin } from '../midlewares/auth.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Máximo 5 mensajes por IP cada 15 minutos (en las pruebas automáticas no se limita)
const limitarEnvios = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Enviaste muchos mensajes seguidos. Intenta de nuevo en unos minutos.' },
});

/**
 * @swagger
 * /api/v1/contacto:
 *   post:
 *     summary: Enviar un mensaje desde el formulario de contacto (público)
 *     tags: [Contacto]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, email, mensaje]
 *             properties:
 *               nombre: { type: string, example: Juan Pérez }
 *               email: { type: string, example: juan@gmail.com }
 *               mensaje: { type: string, example: Hola, ¿tienen stock de cemento? }
 *     responses:
 *       201: { description: Mensaje recibido }
 *       400: { description: Datos inválidos }
 *       429: { description: Demasiados envíos seguidos }
 */
router.post('/', limitarEnvios, async (req, res) => {
  const { nombre, email, mensaje } = req.body ?? {};
  const n = typeof nombre === 'string' ? nombre.trim() : '';
  const e = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const m = typeof mensaje === 'string' ? mensaje.trim() : '';

  if (n.length < 3 || n.length > 100) {
    return res.status(400).json({ error: 'El nombre debe tener entre 3 y 100 caracteres.' });
  }
  if (!EMAIL_REGEX.test(e) || e.length > 150) {
    return res.status(400).json({ error: 'Debes indicar un correo electrónico válido.' });
  }
  if (m.length < 10 || m.length > 1000) {
    return res.status(400).json({ error: 'El mensaje debe tener entre 10 y 1000 caracteres.' });
  }

  await pool.query(
    'INSERT INTO mensajes_contacto (nombre, email, mensaje) VALUES ($1, $2, $3)',
    [n, e, m]
  );
  res.status(201).json({ mensaje: 'Recibimos tu mensaje. Te responderemos a la brevedad.' });
});

/**
 * @swagger
 * /api/v1/contacto:
 *   get:
 *     summary: Ver los últimos mensajes de contacto (solo Administrador)
 *     tags: [Contacto]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista [{id, nombre, email, mensaje, creado_en}] (máximo 100)" }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/', verificarToken, requiereAdmin, async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, nombre, email, mensaje, creado_en FROM mensajes_contacto ORDER BY creado_en DESC LIMIT 100'
  );
  res.status(200).json(rows);
});

export default router;