import express from 'express';
import * as repo from '../repositories/productosRepository.js';
import { verificarToken, requiereAdmin } from '../midlewares/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/v1/productos:
 *   get:
 *     summary: Listar todos los productos del inventario
 *     tags: [Productos]
 *     responses:
 *       200: { description: Lista de productos }
 */
router.get('/', async (req, res) => {
  res.status(200).json(await repo.listar());
});

/**
 * @swagger
 * /api/v1/productos/{codigo}:
 *   get:
 *     summary: Obtener detalle de un producto por su código
 *     tags: [Productos]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     responses:
 *       200: { description: Datos del producto }
 *       404: { description: Producto no encontrado }
 */
router.get('/:codigo', async (req, res) => {
  const producto = await repo.buscarPorCodigo(req.params.codigo);
  if (!producto) return res.status(404).json({ error: 'Producto no encontrado.' });
  res.status(200).json(producto);
});

/**
 * @swagger
 * /api/v1/productos:
 *   post:
 *     summary: Crear un nuevo producto (solo Administrador)
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nombre, categoria, precio_compra, precio_venta]
 *             properties:
 *               codigo: { type: string, example: HM-002 }
 *               nombre: { type: string, example: Destornillador Phillips PH2 }
 *               categoria: { type: string, example: Herramientas manuales }
 *               subcategoria: { type: string, example: Destornilladores }
 *               marca: { type: string, example: Stanley }
 *               unidad: { type: string, example: unidad }
 *               precio_compra: { type: number, example: 2500 }
 *               precio_venta: { type: number, example: 4990 }
 *               stock: { type: integer, example: 30 }
 *               stock_minimo: { type: integer, example: 5 }
 *     responses:
 *       201: { description: Producto creado correctamente }
 *       400: { description: Faltan campos obligatorios }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       409: { description: El código de producto ya existe }
 */
router.post('/', verificarToken, requiereAdmin, async (req, res) => {
  const { codigo, nombre, categoria, precio_compra, precio_venta } = req.body;
  if (!codigo || !nombre || !categoria || precio_compra === undefined || precio_venta === undefined) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios: codigo, nombre, categoria, precio_compra y precio_venta.',
    });
  }

  if (await repo.buscarPorCodigo(codigo)) {
    return res.status(409).json({ error: `Ya existe un producto con el código ${codigo}.` });
  }

  const creado = await repo.crear(req.body);
  res.status(201).json({ mensaje: 'Producto creado correctamente', producto: creado });
});

/**
 * @swagger
 * /api/v1/productos/{codigo}:
 *   put:
 *     summary: Actualizar un producto existente (solo Administrador)
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre: { type: string }
 *               categoria: { type: string }
 *               subcategoria: { type: string }
 *               marca: { type: string }
 *               unidad: { type: string }
 *               precio_compra: { type: number }
 *               precio_venta: { type: number }
 *               stock: { type: integer }
 *               stock_minimo: { type: integer }
 *     responses:
 *       200: { description: Producto actualizado correctamente }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Producto no encontrado }
 */
router.put('/:codigo', verificarToken, requiereAdmin, async (req, res) => {
  const actual = await repo.buscarPorCodigo(req.params.codigo);
  if (!actual) return res.status(404).json({ error: 'Producto no encontrado.' });

  const actualizado = await repo.actualizar(req.params.codigo, {
    ...actual,
    ...req.body,
  });
  res.status(200).json({ mensaje: 'Producto actualizado correctamente', producto: actualizado });
});

/**
 * @swagger
 * /api/v1/productos/{codigo}:
 *   delete:
 *     summary: Eliminar un producto del inventario (solo Administrador)
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     responses:
 *       200: { description: Producto eliminado correctamente }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Producto no encontrado }
 */
router.delete('/:codigo', verificarToken, requiereAdmin, async (req, res) => {
  const eliminado = await repo.eliminar(req.params.codigo);
  if (!eliminado) return res.status(404).json({ error: 'Producto no encontrado.' });
  res.status(200).json({ mensaje: 'Producto eliminado correctamente', producto: eliminado });
});

export default router;
