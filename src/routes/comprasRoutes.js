import express from 'express';
import * as repo from '../repositories/comprasRepository.js';
import { verificarToken } from '../midlewares/auth.js';

const router = express.Router();

router.use(verificarToken);

/**
 * @swagger
 * /api/v1/compras:
 *   get:
 *     summary: Listar las compras del usuario autenticado (más recientes primero)
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista de compras [{id, fecha, subtotal, iva, envio, total, items}]" }
 *       401: { description: No autenticado }
 */
router.get('/', async (req, res) => {
  res.status(200).json(await repo.listarPorUsuario(req.user.id));
});

/**
 * @swagger
 * /api/v1/compras:
 *   post:
 *     summary: Finalizar la compra con lo que hay en el carrito
 *     description: |
 *       En una sola transacción valida el stock, descuenta el stock de cada producto,
 *       guarda la compra con su detalle y vacía el carrito. Los precios y totales
 *       los calcula el servidor (el cliente no envía montos).
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201: { description: Compra creada }
 *       400: { description: El carrito está vacío }
 *       401: { description: No autenticado }
 *       409: { description: Stock insuficiente en algún producto }
 */
router.post('/', async (req, res) => {
  const compra = await repo.crearDesdeCarrito(req.user.id);
  res.status(201).json({ mensaje: 'Compra realizada', compra });
});

export default router;