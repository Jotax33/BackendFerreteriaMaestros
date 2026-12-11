import express from 'express';
import * as repo from '../repositories/comprasRepository.js';
import { verificarToken, requiereRol, requiereAdmin } from '../midlewares/auth.js';
import { COMUNAS_DESPACHO } from '../utils/despacho.js';

const router = express.Router();

router.use(verificarToken);

const soloNumero = (valor) => /^\d+$/.test(valor);

/**
 * @swagger
 * /api/v1/compras:
 *   get:
 *     summary: Listar las compras del usuario autenticado (más recientes primero)
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista de compras con estado, entrega, pago e ítems" }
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
 *       En una sola transacción valida stock, cobertura de despacho y crédito,
 *       descuenta el stock, guarda la compra con su detalle y vacía el carrito.
 *       Los montos los calcula el servidor. Si algún ítem es despacho, se exige
 *       dirección y una comuna con cobertura.
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               direccion: { type: string, example: Av. Francisco de Aguirre 123 }
 *               comuna: { type: string, example: La Serena }
 *               forma_pago: { type: string, enum: [contado, cuenta_corriente], example: contado }
 *     responses:
 *       201: { description: Compra creada (estado inicial recibido) }
 *       400: { description: Carrito vacío, o falta dirección/comuna para despacho }
 *       401: { description: No autenticado }
 *       403: { description: Cuenta corriente no habilitada }
 *       409: { description: Sin stock suficiente o límite de crédito superado }
 *       422: { description: La comuna no tiene cobertura de despacho }
 */
router.post('/', async (req, res) => {
  const { direccion, comuna, forma_pago = 'contado' } = req.body ?? {};
  if (!['contado', 'cuenta_corriente'].includes(forma_pago)) {
    return res.status(400).json({ error: 'forma_pago debe ser "contado" o "cuenta_corriente".' });
  }
  const compra = await repo.crearDesdeCarrito(req.user.id, { direccion, comuna, formaPago: forma_pago });
  res.status(201).json({ mensaje: 'Compra realizada', compra });
});

/**
 * @swagger
 * /api/v1/compras/cobertura:
 *   get:
 *     summary: Comunas con despacho a domicilio
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "{ comunas: [string] }" }
 *       401: { description: No autenticado }
 */
router.get('/cobertura', (req, res) => {
  res.status(200).json({ comunas: COMUNAS_DESPACHO });
});

/**
 * @swagger
 * /api/v1/compras/gestion:
 *   get:
 *     summary: Listar todos los pedidos (Administrador y Vendedor)
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: estado, required: false, schema: { type: string, enum: [recibido, en_preparacion, despachado, listo_retiro, entregado, cancelado] } }
 *     responses:
 *       200: { description: Lista de pedidos }
 *       400: { description: Estado inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador o Vendedor }
 */
router.get('/gestion', requiereRol('Administrador', 'Vendedor'), async (req, res) => {
  const { estado } = req.query;
  if (estado && !repo.ESTADOS.includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  res.status(200).json(await repo.listarTodas(estado));
});

/**
 * @swagger
 * /api/v1/compras/usuario/{idUsuario}:
 *   get:
 *     summary: Historial de compras de un usuario (solo Administrador)
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: idUsuario, required: true, schema: { type: integer }, example: 1 }
 *     responses:
 *       200: { description: Compras del usuario }
 *       400: { description: ID inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/usuario/:idUsuario', requiereAdmin, async (req, res) => {
  if (!soloNumero(req.params.idUsuario)) {
    return res.status(400).json({ error: 'El ID de usuario debe ser numérico.' });
  }
  res.status(200).json(await repo.listarPorUsuario(Number(req.params.idUsuario)));
});

/**
 * @swagger
 * /api/v1/compras/{id}:
 *   get:
 *     summary: Comprobante de una compra
 *     description: El dueño de la compra, el Vendedor y el Administrador pueden consultarla.
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     responses:
 *       200: { description: Detalle de la compra }
 *       400: { description: ID inválido }
 *       401: { description: No autenticado }
 *       403: { description: La compra es de otro usuario }
 *       404: { description: Compra no encontrada }
 */
router.get('/:id', async (req, res) => {
  if (!soloNumero(req.params.id)) {
    return res.status(400).json({ error: 'El ID de la compra debe ser numérico.' });
  }
  const compra = await repo.buscarPorId(Number(req.params.id));
  if (!compra) return res.status(404).json({ error: 'Compra no encontrada.' });

  const esPersonal = ['Administrador', 'Vendedor'].includes(req.user.rol);
  if (!esPersonal && compra.id_usuario !== req.user.id) {
    return res.status(403).json({ error: 'No puedes ver compras de otro usuario.' });
  }
  res.status(200).json(compra);
});

/**
 * @swagger
 * /api/v1/compras/{id}/estado:
 *   patch:
 *     summary: Cambiar el estado de un pedido (Administrador y Vendedor)
 *     description: |
 *       Transiciones válidas: recibido → en_preparacion → despachado (si es despacho)
 *       o listo_retiro (si es retiro) → entregado. Se puede cancelar hasta en_preparacion
 *       y al cancelar se devuelve el stock.
 *     tags: [Compras]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [estado]
 *             properties:
 *               estado: { type: string, enum: [en_preparacion, despachado, listo_retiro, entregado, cancelado] }
 *     responses:
 *       200: { description: Pedido actualizado }
 *       400: { description: Estado o ID inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador o Vendedor }
 *       404: { description: Compra no encontrada }
 *       409: { description: Transición no permitida }
 */
router.patch('/:id/estado', requiereRol('Administrador', 'Vendedor'), async (req, res) => {
  if (!soloNumero(req.params.id)) {
    return res.status(400).json({ error: 'El ID de la compra debe ser numérico.' });
  }
  const { estado } = req.body ?? {};
  if (!repo.ESTADOS.includes(estado)) {
    return res.status(400).json({ error: `Estado inválido. Usa: ${repo.ESTADOS.join(', ')}.` });
  }
  res.status(200).json(await repo.cambiarEstado(Number(req.params.id), estado));
});

export default router;