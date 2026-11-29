import express from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import * as repo from '../repositories/usuariosRepository.js';
import { firmarToken, EXPIRA_SEGUNDOS } from '../config/jwt.js';
import { verificarToken } from '../midlewares/auth.js';
import { validarRegistro, bloquearCorreoMaestros } from '../midlewares/validad.js';
import { ROL } from '../utils/roles.js';

const router = express.Router();

const limitarIntentos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo en unos minutos.' },
});

// Hash falso para que el tiempo de respuesta no revele si el correo existe.
const HASH_FALSO = bcrypt.hashSync('no-existe', 10);

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     summary: Registrar un cliente (rol Cliente registrado). Los correos @maestros.cl no se pueden auto-registrar.
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, email, password]
 *             properties:
 *               nombre: { type: string, example: Juan Pérez }
 *               email: { type: string, example: juan@gmail.com }
 *               telefono: { type: string, example: "912345678" }
 *               password: { type: string, example: clave123 }
 *     responses:
 *       201: { description: Usuario registrado }
 *       400: { description: Datos inválidos }
 *       409: { description: El correo ya está registrado }
 */
router.post('/register', limitarIntentos, validarRegistro, bloquearCorreoMaestros, async (req, res) => {
  const { nombre, email, telefono, password } = req.body;

  if (await repo.buscarPorEmail(email)) {
    return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
  }

  const usuario = await repo.crear({
    nombre, email, telefono,
    hash: await bcrypt.hash(password, 10),
    rolId: ROL.CLIENTE,
  });

  res.status(201).json({ mensaje: 'Usuario registrado correctamente', usuario });
});

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Iniciar sesión y obtener token JWT
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, example: admin@maestros.cl }
 *               password: { type: string, example: Admin1234! }
 *     responses:
 *       200:
 *         description: "{ accessToken, tokenType: Bearer, expiresIn, usuario }"
 *       400: { description: Faltan credenciales }
 *       401: { description: Credenciales inválidas o cuenta desactivada }
 */
router.post('/login', limitarIntentos, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = req.body?.password;

  if (!email || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Debe ingresar correo y contraseña.' });
  }

  const u = await repo.buscarConHash(email);
  const passwordValida = await bcrypt.compare(password, u ? u.password_hash : HASH_FALSO);

  if (!u || !passwordValida) {
    return res.status(401).json({ error: 'Credenciales inválidas.' });
  }
  if (!u.activo) {
    return res.status(401).json({ error: 'La cuenta se encuentra desactivada.' });
  }

  const accessToken = firmarToken(u);
  const { password_hash, ...usuario } = u;

  res.status(200).json({
    mensaje: 'Inicio de sesión exitoso',
    accessToken,
    token: accessToken, // alias por compatibilidad
    tokenType: 'Bearer',
    expiresIn: EXPIRA_SEGUNDOS,
    usuario,
  });
});

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Perfil del usuario autenticado (lo usa el frontend al cargar la página)
 *     tags: [Autenticación]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "{ id, nombre, email, telefono, rol, rol_id, activo, creado_en }" }
 *       401: { description: Token ausente, inválido o cuenta no disponible }
 */
router.get('/me', verificarToken, (req, res) => {
  res.status(200).json(req.user);
});

export default router;
