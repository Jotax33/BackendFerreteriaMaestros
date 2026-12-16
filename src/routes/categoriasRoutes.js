import express from 'express';
import pool from '../config/db.js';
import { verificarToken, requiereAdmin } from '../midlewares/auth.js';

const router = express.Router();

const nombreValido = (v) =>
  typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 80;

/**
 * @swagger
 * /api/v1/categorias:
 *   get:
 *     summary: Listar las categorías con la cantidad de productos de cada una (público)
 *     tags: [Categorías]
 *     responses:
 *       200: { description: "Lista [{id, nombre, productos}]" }
 */
router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.nombre, COUNT(p.codigo)::int AS productos
       FROM categorias c
       LEFT JOIN productos p ON p.categoria = c.nombre
      GROUP BY c.id
      ORDER BY c.nombre`
  );
  res.status(200).json(rows);
});

/**
 * @swagger
 * /api/v1/categorias:
 *   post:
 *     summary: Crear una categoría (solo Administrador)
 *     tags: [Categorías]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre]
 *             properties:
 *               nombre: { type: string, example: Cerrajería }
 *     responses:
 *       201: { description: Categoría creada }
 *       400: { description: Nombre inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       409: { description: Ya existe una categoría con ese nombre }
 */
router.post('/', verificarToken, requiereAdmin, async (req, res) => {
  const nombre = req.body?.nombre;
  if (!nombreValido(nombre)) {
    return res.status(400).json({ error: 'El nombre de la categoría debe tener entre 2 y 80 caracteres.' });
  }
  const limpio = nombre.trim();
  const { rows: repetida } = await pool.query(
    'SELECT 1 FROM categorias WHERE LOWER(nombre) = LOWER($1)', [limpio]);
  if (repetida.length > 0) {
    return res.status(409).json({ error: `Ya existe la categoría "${limpio}".` });
  }
  const { rows } = await pool.query(
    'INSERT INTO categorias (nombre) VALUES ($1) RETURNING id, nombre', [limpio]);
  res.status(201).json({
    mensaje: 'Categoría creada correctamente',
    categoria: { ...rows[0], productos: 0 },
  });
});

/**
 * @swagger
 * /api/v1/categorias/{id}:
 *   put:
 *     summary: Renombrar una categoría y actualizar sus productos (solo Administrador)
 *     tags: [Categorías]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre]
 *             properties:
 *               nombre: { type: string, example: Pinturas y barnices }
 *     responses:
 *       200: { description: Categoría actualizada }
 *       400: { description: Datos inválidos }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Categoría no encontrada }
 *       409: { description: Ya existe otra categoría con ese nombre }
 */
router.put('/:id', verificarToken, requiereAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'El ID de la categoría debe ser numérico.' });
  }
  const nombre = req.body?.nombre;
  if (!nombreValido(nombre)) {
    return res.status(400).json({ error: 'El nombre de la categoría debe tener entre 2 y 80 caracteres.' });
  }
  const limpio = nombre.trim();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [actual] } = await client.query(
      'SELECT id, nombre FROM categorias WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!actual) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Categoría no encontrada.' });
    }
    const { rows: repetida } = await client.query(
      'SELECT 1 FROM categorias WHERE LOWER(nombre) = LOWER($1) AND id <> $2', [limpio, actual.id]);
    if (repetida.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Ya existe la categoría "${limpio}".` });
    }
    await client.query('UPDATE categorias SET nombre = $2 WHERE id = $1', [actual.id, limpio]);
    // Los productos guardan el nombre de la categoría: se actualizan juntos
    const { rowCount } = await client.query(
      'UPDATE productos SET categoria = $2 WHERE categoria = $1', [actual.nombre, limpio]);
    await client.query('COMMIT');
    res.status(200).json({
      mensaje: 'Categoría actualizada correctamente',
      categoria: { id: actual.id, nombre: limpio, productos: rowCount },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

/**
 * @swagger
 * /api/v1/categorias/{id}:
 *   delete:
 *     summary: Eliminar una categoría sin productos (solo Administrador)
 *     tags: [Categorías]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 12 }
 *     responses:
 *       200: { description: Categoría eliminada }
 *       400: { description: ID inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Categoría no encontrada }
 *       409: { description: La categoría tiene productos }
 */
router.delete('/:id', verificarToken, requiereAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'El ID de la categoría debe ser numérico.' });
  }
  const { rows: [categoria] } = await pool.query(
    'SELECT id, nombre FROM categorias WHERE id = $1', [req.params.id]);
  if (!categoria) return res.status(404).json({ error: 'Categoría no encontrada.' });

  const { rows: [uso] } = await pool.query(
    'SELECT COUNT(*)::int AS n FROM productos WHERE categoria = $1', [categoria.nombre]);
  if (uso.n > 0) {
    return res.status(409).json({
      error: `No puedes eliminar "${categoria.nombre}": tiene ${uso.n} producto(s). Cámbialos de categoría primero.`,
    });
  }
  await pool.query('DELETE FROM categorias WHERE id = $1', [categoria.id]);
  res.status(200).json({ mensaje: 'Categoría eliminada correctamente', categoria });
});

export default router;