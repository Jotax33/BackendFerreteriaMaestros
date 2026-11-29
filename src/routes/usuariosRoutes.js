import express from 'express';
import bcrypt from 'bcrypt';
import * as repo from '../repositories/usuariosRepository.js';
import {
  verificarToken, requiereAdmin, validarIdParam, verificarPropietarioOAdmin,
} from '../midlewares/auth.js';
import { validarRegistro, validarActualizacionUsuario } from '../midlewares/validad.js';
import { ROL, ROLES_VALIDOS, MENSAJE_ROLES, DOMINIO_ADMIN, esCorreoMaestros, errorCorreoParaRol } from '../utils/roles.js';

const router = express.Router();

/**
 * @swagger
 * /api/v1/usuarios:
 *   get:
 *     summary: Listar todos los usuarios (solo Administrador)
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Lista de usuarios }
 *       401: { description: Token no proporcionado o inválido }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/', verificarToken, requiereAdmin, async (req, res) => {
  res.status(200).json(await repo.listar());
});

/**
 * @swagger
 * /api/v1/usuarios/{id}:
 *   get:
 *     summary: Detalle de un usuario (el propio usuario o un Administrador)
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Datos del usuario }
 *       401: { description: No autenticado }
 *       403: { description: Prohibido consultar a otro usuario }
 *       404: { description: Usuario no encontrado }
 */
router.get('/:id', validarIdParam, verificarToken, verificarPropietarioOAdmin, async (req, res) => {
  const usuario = await repo.buscarPorId(Number(req.params.id));
  if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.status(200).json(usuario);
});

/**
 * @swagger
 * /api/v1/usuarios:
 *   post:
 *     summary: Crear un usuario con rol específico (solo Administrador). Un Administrador exige correo @maestros.cl.
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, email, password, rol_id]
 *             properties:
 *               nombre: { type: string, example: Carlos Vendedor }
 *               email: { type: string, example: carlos@maestros.cl }
 *               telefono: { type: string, example: "912345678" }
 *               password: { type: string, example: Vendedor123 }
 *               rol_id: { type: integer, example: 2, description: "1 Admin, 2 Vendedor, 3 Contratista, 4 Cliente" }
 *     responses:
 *       201: { description: Usuario creado }
 *       400: { description: Datos inválidos, rol fuera de rango o admin sin correo @maestros.cl }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       409: { description: El correo ya está registrado }
 */
router.post('/', verificarToken, requiereAdmin, validarRegistro, async (req, res) => {
  const { nombre, email, telefono, password } = req.body;
  const rolId = req.body.rol_id === undefined ? ROL.CLIENTE : Number(req.body.rol_id);

  if (!ROLES_VALIDOS.includes(rolId)) return res.status(400).json({ error: MENSAJE_ROLES });

  const errorCorreo = errorCorreoParaRol(email, rolId);
  if (errorCorreo) return res.status(400).json({ error: errorCorreo });

  if (await repo.buscarPorEmail(email)) {
    return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
  }

  const usuario = await repo.crear({
    nombre, email, telefono, rolId, hash: await bcrypt.hash(password, 10),
  });
  res.status(201).json({ mensaje: 'Usuario creado exitosamente por el Administrador', usuario });
});

/**
 * @swagger
 * /api/v1/usuarios/{id}:
 *   put:
 *     summary: Actualizar un usuario. El rol y el estado solo los cambia un Administrador.
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre: { type: string }
 *               email: { type: string }
 *               telefono: { type: string, nullable: true }
 *               password: { type: string }
 *               rol_id: { type: integer }
 *               activo: { type: boolean }
 *     responses:
 *       200: { description: Usuario actualizado }
 *       400: { description: Datos inválidos }
 *       403: { description: Sin permisos para editar a este usuario o cambiar rol/estado }
 *       404: { description: Usuario no encontrado }
 *       409: { description: Correo en uso }
 */
router.put('/:id', validarIdParam, verificarToken, verificarPropietarioOAdmin, validarActualizacionUsuario, async (req, res) => {
  const id = Number(req.params.id);
  const { nombre, email, telefono, password, rol_id, activo } = req.body;
  const solicitanteEsAdmin = req.user.rol_id === ROL.ADMIN;

  if (!solicitanteEsAdmin && (rol_id !== undefined || activo !== undefined)) {
    return res.status(403).json({
      error: 'Acceso prohibido. Solo un Administrador puede modificar el rol o el estado de un usuario.',
    });
  }

  const actual = await repo.buscarPorId(id);
  if (!actual) return res.status(404).json({ error: 'Usuario no encontrado.' });

  const rolId = rol_id !== undefined ? Number(rol_id) : actual.rol_id;
  if (!ROLES_VALIDOS.includes(rolId)) return res.status(400).json({ error: MENSAJE_ROLES });

  const nuevoEmail = email ?? actual.email;
  const errorCorreo = errorCorreoParaRol(nuevoEmail, rolId);
  if (errorCorreo) return res.status(400).json({ error: errorCorreo });

  if (!solicitanteEsAdmin && nuevoEmail !== actual.email && esCorreoMaestros(nuevoEmail)) {
    return res.status(400).json({ error: `Los correos ${DOMINIO_ADMIN} los asigna un administrador.` });
  }

  const nuevoActivo = activo !== undefined ? Boolean(activo) : actual.activo;
  if (id === req.user.id && solicitanteEsAdmin && (rolId !== ROL.ADMIN || !nuevoActivo)) {
    return res.status(400).json({ error: 'No puedes quitarte tu propio rol de administrador ni desactivarte.' });
  }

  const usuario = await repo.actualizar(id, {
    nombre: nombre ?? actual.nombre,
    email: nuevoEmail,
    telefono: telefono !== undefined ? telefono : actual.telefono,
    hash: password ? await bcrypt.hash(password, 10) : null,
    rolId,
    activo: nuevoActivo,
  });

  res.status(200).json({ mensaje: 'Usuario actualizado correctamente', usuario });
});

/**
 * @swagger
 * /api/v1/usuarios/{id}/rol:
 *   patch:
 *     summary: Cambiar el rol de un usuario (solo Administrador). Un Administrador exige correo @maestros.cl.
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rol_id]
 *             properties:
 *               rol_id: { type: integer, example: 3 }
 *     responses:
 *       200: { description: Rol actualizado }
 *       400: { description: rol_id inválido o correo no permitido para ese rol }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Usuario no encontrado }
 */
router.patch('/:id/rol', validarIdParam, verificarToken, requiereAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const rolId = Number(req.body?.rol_id);
  if (!ROLES_VALIDOS.includes(rolId)) return res.status(400).json({ error: MENSAJE_ROLES });

  const actual = await repo.buscarPorId(id);
  if (!actual) return res.status(404).json({ error: 'Usuario no encontrado.' });

  const errorCorreo = errorCorreoParaRol(actual.email, rolId);
  if (errorCorreo) return res.status(400).json({ error: errorCorreo });

  if (id === req.user.id && rolId !== ROL.ADMIN) {
    return res.status(400).json({ error: 'No puedes quitarte tu propio rol de administrador.' });
  }

  const usuario = await repo.actualizar(id, {
    nombre: actual.nombre, email: actual.email, telefono: actual.telefono,
    hash: null, rolId, activo: actual.activo,
  });
  res.status(200).json({ mensaje: 'Rol actualizado correctamente', usuario });
});

/**
 * @swagger
 * /api/v1/usuarios/{id}:
 *   delete:
 *     summary: Eliminar un usuario (solo Administrador; no puede eliminarse a sí mismo)
 *     tags: [Usuarios]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Usuario eliminado }
 *       400: { description: No puedes eliminarte a ti mismo }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Usuario no encontrado }
 */
router.delete('/:id', validarIdParam, verificarToken, requiereAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta.' });
  }
  const eliminado = await repo.eliminar(id);
  if (!eliminado) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.status(200).json({ mensaje: 'Usuario eliminado correctamente', usuario: eliminado });
});

export default router;
