import express from 'express';
import pool from '../config/db.js';
import { verificarToken, requiereAdmin } from '../midlewares/auth.js';

const router = express.Router();

router.use(verificarToken);

const redondear = (n) => Math.round(Number(n) * 100) / 100;
const ROLES_CLIENTE = ['Contratista', 'Cliente registrado'];

/**
 * @swagger
 * /api/v1/cuenta-corriente/mi:
 *   get:
 *     summary: Estado de mi cuenta corriente (límite, saldo y compras pendientes de pago)
 *     tags: [Cuenta corriente]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "{habilitado, limite, saldo, disponible, pendientes:[{id, fecha, total}]}" }
 *       401: { description: No autenticado }
 */
router.get('/mi', async (req, res) => {
  const { rows: [u] } = await pool.query(
    'SELECT cuenta_corriente, limite_credito FROM usuarios WHERE id = $1', [req.user.id]);
  const { rows: pendientes } = await pool.query(
    `SELECT id_compra AS id, fecha, total FROM compras
      WHERE id_usuario = $1 AND pago_pendiente AND estado <> 'cancelado'
      ORDER BY fecha`, [req.user.id]);

  const saldo = redondear(pendientes.reduce((s, c) => s + Number(c.total), 0));
  const limite = Number(u.limite_credito);
  res.status(200).json({
    habilitado: u.cuenta_corriente,
    limite,
    saldo,
    disponible: redondear(limite - saldo),
    pendientes: pendientes.map((c) => ({ ...c, total: Number(c.total) })),
  });
});

/**
 * @swagger
 * /api/v1/cuenta-corriente:
 *   get:
 *     summary: Cuentas corrientes de los clientes y contratistas (solo Administrador)
 *     tags: [Cuenta corriente]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista [{id, nombre, email, rol, habilitado, limite, saldo, compras_pendientes}]" }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/', requiereAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.email, r.nombre AS rol,
            u.cuenta_corriente AS habilitado, u.limite_credito AS limite,
            COALESCE(SUM(c.total) FILTER (WHERE c.pago_pendiente AND c.estado <> 'cancelado'), 0) AS saldo,
            (COUNT(c.id_compra) FILTER (WHERE c.pago_pendiente AND c.estado <> 'cancelado'))::int AS compras_pendientes
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       LEFT JOIN compras c ON c.id_usuario = u.id
      WHERE r.nombre = ANY($1) AND u.activo
      GROUP BY u.id, r.nombre
      ORDER BY u.cuenta_corriente DESC, u.nombre`,
    [ROLES_CLIENTE]
  );
  res.status(200).json(rows.map((r) => ({
    ...r,
    limite: Number(r.limite),
    saldo: redondear(r.saldo),
  })));
});

/**
 * @swagger
 * /api/v1/cuenta-corriente/{id}:
 *   patch:
 *     summary: Habilitar o deshabilitar la cuenta corriente de un cliente y fijar su límite (solo Administrador)
 *     tags: [Cuenta corriente]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 2 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [habilitado, limite_credito]
 *             properties:
 *               habilitado: { type: boolean, example: true }
 *               limite_credito: { type: number, example: 200000 }
 *     responses:
 *       200: { description: Cuenta actualizada }
 *       400: { description: Datos inválidos }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: Cliente no encontrado }
 */
router.patch('/:id', requiereAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'El ID de usuario debe ser numérico.' });
  }
  const { habilitado, limite_credito } = req.body ?? {};
  const limite = Number(limite_credito);
  if (typeof habilitado !== 'boolean') {
    return res.status(400).json({ error: 'El campo "habilitado" debe ser true o false.' });
  }
  if (!Number.isFinite(limite) || limite < 0 || limite > 100000000) {
    return res.status(400).json({ error: 'El límite de crédito debe ser un número entre 0 y 100.000.000.' });
  }
  if (habilitado && limite <= 0) {
    return res.status(400).json({ error: 'Para habilitar la cuenta corriente indica un límite de crédito mayor que 0.' });
  }

  const { rows } = await pool.query(
    `UPDATE usuarios u SET cuenta_corriente = $2, limite_credito = $3
       FROM roles r
      WHERE u.id = $1 AND r.id = u.rol_id AND r.nombre = ANY($4)
      RETURNING u.id, u.nombre, u.cuenta_corriente AS habilitado, u.limite_credito AS limite`,
    [req.params.id, habilitado, limite, ROLES_CLIENTE]
  );
  if (!rows[0]) {
    return res.status(404).json({ error: 'Cliente no encontrado (solo clientes y contratistas pueden tener cuenta corriente).' });
  }
  res.status(200).json({ ...rows[0], limite: Number(rows[0].limite) });
});

/**
 * @swagger
 * /api/v1/cuenta-corriente/{id}/pago:
 *   post:
 *     summary: Registrar el pago de fin de mes de un cliente (solo Administrador)
 *     description: Marca como pagadas todas las compras con pago pendiente del cliente y deja su saldo en 0.
 *     tags: [Cuenta corriente]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 2 }
 *     responses:
 *       200: { description: "{mensaje, compras_saldadas, monto}" }
 *       400: { description: ID inválido }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 *       404: { description: El cliente no tiene pagos pendientes }
 */
router.post('/:id/pago', requiereAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'El ID de usuario debe ser numérico.' });
  }
  const { rows: [r] } = await pool.query(
    `WITH pagadas AS (
       UPDATE compras SET pago_pendiente = FALSE, actualizado_en = NOW()
        WHERE id_usuario = $1 AND pago_pendiente
        RETURNING total, estado
     )
     SELECT (COUNT(*) FILTER (WHERE estado <> 'cancelado'))::int AS compras,
            COALESCE(SUM(total) FILTER (WHERE estado <> 'cancelado'), 0) AS monto
       FROM pagadas`,
    [req.params.id]
  );
  if (r.compras === 0) {
    return res.status(404).json({ error: 'El cliente no tiene pagos pendientes.' });
  }
  res.status(200).json({
    mensaje: 'Pago registrado',
    compras_saldadas: r.compras,
    monto: redondear(r.monto),
  });
});

export default router;