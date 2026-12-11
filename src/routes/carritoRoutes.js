import express from 'express';
import * as carrito from '../repositories/carritoRepository.js';
import * as productos from '../repositories/productosRepository.js';
import { verificarToken } from '../midlewares/auth.js';

const router = express.Router();

const METODOS_ENVIO = ['retiro', 'despacho'];
const MENSAJE_STOCK = 'Cantidad no válida o sin stock suficiente';

// Todas las rutas del carrito exigen sesión: cada usuario solo ve y modifica su propio carrito.
router.use(verificarToken);

/**
 * @swagger
 * /api/v1/carrito:
 *   get:
 *     summary: Ver el carrito del usuario autenticado
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista de ítems [{codigo, nombre, precio, cantidad, envio, stock}]" }
 *       401: { description: No autenticado }
 */
router.get('/', async (req, res) => {
  res.status(200).json(await carrito.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/carrito/items:
 *   post:
 *     summary: Agregar un producto al carrito (suma a la cantidad que ya tenga)
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, cantidad]
 *             properties:
 *               codigo: { type: string, example: HM-001 }
 *               cantidad: { type: integer, example: 2 }
 *               metodo_envio: { type: string, enum: [retiro, despacho], example: retiro }
 *     responses:
 *       201: { description: Carrito actualizado }
 *       400: { description: Datos inválidos }
 *       404: { description: Producto no encontrado }
 *       409: { description: Sin stock suficiente }
 */
router.post('/items', async (req, res) => {
  const { codigo, cantidad, metodo_envio } = req.body ?? {};
  const cant = Number(cantidad);
  if (!codigo || typeof codigo !== 'string') {
    return res.status(400).json({ error: 'El código del producto es obligatorio.' });
  }
  if (!Number.isInteger(cant) || cant <= 0) {
    return res.status(400).json({ error: 'La cantidad debe ser un número entero mayor que 0.' });
  }
  if (metodo_envio !== undefined && metodo_envio !== null && metodo_envio !== '' &&
      !METODOS_ENVIO.includes(metodo_envio)) {
    return res.status(400).json({ error: 'El método de envío debe ser "retiro" o "despacho".' });
  }
  const producto = await productos.buscarPorCodigo(codigo);
  if (!producto) return res.status(404).json({ error: 'Producto no encontrado.' });
  const actual = await carrito.buscarItem(req.user.id, codigo);
  if (cant + (actual?.cantidad ?? 0) > producto.stock) {
    return res.status(409).json({ error: MENSAJE_STOCK });
  }
  await carrito.agregar(req.user.id, codigo, cant, metodo_envio || null);
  res.status(201).json(await carrito.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/carrito/items/{codigo}:
 *   patch:
 *     summary: Fijar la cantidad de un producto del carrito (0 lo elimina)
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [cantidad]
 *             properties:
 *               cantidad: { type: integer, example: 3 }
 *     responses:
 *       200: { description: Carrito actualizado }
 *       400: { description: Cantidad inválida }
 *       404: { description: El producto no está en el carrito }
 *       409: { description: Sin stock suficiente }
 */
router.patch('/items/:codigo', async (req, res) => {
  const cant = Number(req.body?.cantidad);
  if (!Number.isInteger(cant) || cant < 0) {
    return res.status(400).json({ error: 'La cantidad debe ser un número entero mayor o igual a 0.' });
  }
  const item = await carrito.buscarItem(req.user.id, req.params.codigo);
  if (!item) return res.status(404).json({ error: 'El producto no está en el carrito.' });
  if (cant === 0) {
    await carrito.quitar(req.user.id, req.params.codigo);
  } else {
    const producto = await productos.buscarPorCodigo(req.params.codigo);
    if (!producto || cant > producto.stock) return res.status(409).json({ error: MENSAJE_STOCK });
    await carrito.fijarCantidad(req.user.id, req.params.codigo, cant);
  }
  res.status(200).json(await carrito.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/carrito/items/{codigo}/envio:
 *   patch:
 *     summary: Cambiar el método de envío de un producto del carrito
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [metodo_envio]
 *             properties:
 *               metodo_envio: { type: string, enum: [retiro, despacho] }
 *     responses:
 *       200: { description: Carrito actualizado }
 *       400: { description: Método de envío inválido }
 *       404: { description: El producto no está en el carrito }
 */
router.patch('/items/:codigo/envio', async (req, res) => {
  const envio = req.body?.metodo_envio;
  if (!METODOS_ENVIO.includes(envio)) {
    return res.status(400).json({ error: 'El método de envío debe ser "retiro" o "despacho".' });
  }
  if (!(await carrito.fijarEnvio(req.user.id, req.params.codigo, envio))) {
    return res.status(404).json({ error: 'El producto no está en el carrito.' });
  }
  res.status(200).json(await carrito.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/carrito/items/{codigo}:
 *   delete:
 *     summary: Quitar un producto del carrito
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     responses:
 *       200: { description: Carrito actualizado }
 *       404: { description: El producto no está en el carrito }
 */
router.delete('/items/:codigo', async (req, res) => {
  if (!(await carrito.quitar(req.user.id, req.params.codigo))) {
    return res.status(404).json({ error: 'El producto no está en el carrito.' });
  }
  res.status(200).json(await carrito.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/carrito:
 *   delete:
 *     summary: Vaciar el carrito
 *     tags: [Carrito]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Carrito vacío }
 */
router.delete('/', async (req, res) => {
  await carrito.vaciar(req.user.id);
  res.status(200).json([]);
});

export default router;