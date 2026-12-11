import express from 'express';
import pool from '../config/db.js';
import { verificarToken, requiereAdmin } from '../midlewares/auth.js';

const router = express.Router();

// Todos los reportes son solo para el Administrador
router.use(verificarToken, requiereAdmin);

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (s) => FECHA_REGEX.test(s ?? '') && !Number.isNaN(Date.parse(s));

/**
 * @swagger
 * /api/v1/reportes/mas-vendidos:
 *   get:
 *     summary: Productos más vendidos (solo Administrador)
 *     description: Suma las unidades vendidas por producto, sin contar compras canceladas.
 *     tags: [Reportes]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: limite, required: false, schema: { type: integer, default: 5, maximum: 50 } }
 *     responses:
 *       200: { description: "Lista [{codigo, nombre, unidades, monto}]" }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/mas-vendidos', async (req, res) => {
  const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 5, 1), 50);
  const { rows } = await pool.query(
    `SELECT p.codigo, p.nombre,
            SUM(d.cantidad)::int AS unidades,
            SUM(d.cantidad * d.precio_unitario) AS monto
       FROM detalle_compra d
       JOIN compras c ON c.id_compra = d.id_compra
       JOIN productos p ON p.codigo = d.codigo
      WHERE c.estado <> 'cancelado'
      GROUP BY p.codigo, p.nombre
      ORDER BY unidades DESC, monto DESC
      LIMIT $1`,
    [limite]
  );
  res.status(200).json(rows.map((r) => ({ ...r, monto: Number(r.monto) })));
});

/**
 * @swagger
 * /api/v1/reportes/compras-por-cliente:
 *   get:
 *     summary: Cantidad de compras y monto total por cliente (solo Administrador)
 *     tags: [Reportes]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista [{id, nombre, email, compras, total}]" }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/compras-por-cliente', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.email,
            COUNT(*)::int AS compras,
            SUM(c.total) AS total
       FROM compras c
       JOIN usuarios u ON u.id = c.id_usuario
      WHERE c.estado <> 'cancelado'
      GROUP BY u.id, u.nombre, u.email
      ORDER BY total DESC`
  );
  res.status(200).json(rows.map((r) => ({ ...r, total: Number(r.total) })));
});

/**
 * @swagger
 * /api/v1/reportes/ventas:
 *   get:
 *     summary: Ventas por período (solo Administrador)
 *     description: Agrupa las ventas por día o por mes. Si no se indican fechas, usa los últimos 365 días.
 *     tags: [Reportes]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: desde, required: false, schema: { type: string, example: "2026-01-01" } }
 *       - { in: query, name: hasta, required: false, schema: { type: string, example: "2026-12-31" } }
 *       - { in: query, name: agrupar, required: false, schema: { type: string, enum: [day, month], default: month } }
 *     responses:
 *       200: { description: "Lista [{periodo, compras, total}]" }
 *       400: { description: Fechas inválidas }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/ventas', async (req, res) => {
  const hoy = new Date();
  const haceUnAnio = new Date(hoy.getTime() - 365 * 24 * 60 * 60 * 1000);
  const desde = req.query.desde ?? haceUnAnio.toISOString().slice(0, 10);
  const hasta = req.query.hasta ?? hoy.toISOString().slice(0, 10);
  const agrupar = req.query.agrupar === 'day' ? 'day' : 'month';

  if (!fechaValida(desde) || !fechaValida(hasta)) {
    return res.status(400).json({ error: 'Las fechas deben tener formato AAAA-MM-DD.' });
  }
  if (desde > hasta) {
    return res.status(400).json({ error: 'La fecha "desde" no puede ser posterior a "hasta".' });
  }

  const { rows } = await pool.query(
    `SELECT date_trunc($3, c.fecha)::date AS periodo,
            COUNT(*)::int AS compras,
            SUM(c.total) AS total
       FROM compras c
      WHERE c.estado <> 'cancelado'
        AND c.fecha >= $1::date
        AND c.fecha < ($2::date + 1)
      GROUP BY 1
      ORDER BY 1`,
    [desde, hasta, agrupar]
  );
  res.status(200).json(rows.map((r) => ({ ...r, total: Number(r.total) })));
});

/**
 * @swagger
 * /api/v1/reportes/criticos:
 *   get:
 *     summary: Productos con stock crítico, es decir stock menor o igual al stock mínimo (solo Administrador)
 *     tags: [Reportes]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Lista de productos críticos, del menor stock al mayor }
 *       401: { description: No autenticado }
 *       403: { description: Requiere rol Administrador }
 */
router.get('/criticos', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM productos WHERE stock <= stock_minimo ORDER BY stock, codigo'
  );
  res.status(200).json(rows);
});

export default router;
