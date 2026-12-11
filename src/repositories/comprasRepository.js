import pool from '../config/db.js';
import { AppError } from '../utils/appError.js';

export const IVA = 0.19;
export const COSTO_DESPACHO = 3990;

const redondear = (n) => Math.round(n * 100) / 100;

const SELECT_COMPRAS = `
  SELECT c.id_compra AS id, c.fecha, c.subtotal, c.iva, c.envio, c.total, c.metodo_envio,
         COALESCE(json_agg(json_build_object(
           'codigo', d.codigo,
           'nombre', p.nombre,
           'cantidad', d.cantidad,
           'precio', d.precio_unitario
         ) ORDER BY d.codigo), '[]') AS items
    FROM compras c
    JOIN detalle_compra d ON d.id_compra = c.id_compra
    JOIN productos p ON p.codigo = d.codigo`;

function formatear(r) {
  return {
    id: r.id,
    fecha: r.fecha,
    subtotal: Number(r.subtotal),
    iva: Number(r.iva),
    envio: Number(r.envio),
    total: Number(r.total),
    metodo_envio: r.metodo_envio,
    items: r.items.map((i) => ({ ...i, precio: Number(i.precio) })),
  };
}

export async function listarPorUsuario(idUsuario) {
  const { rows } = await pool.query(
    `${SELECT_COMPRAS} WHERE c.id_usuario = $1 GROUP BY c.id_compra ORDER BY c.fecha DESC, c.id_compra DESC`,
    [idUsuario]
  );
  return rows.map(formatear);
}

async function buscarPorId(id) {
  const { rows } = await pool.query(`${SELECT_COMPRAS} WHERE c.id_compra = $1 GROUP BY c.id_compra`, [id]);
  return rows[0] ? formatear(rows[0]) : undefined;
}

// Convierte el carrito del usuario en una compra, todo en una transacción:
// bloquea los productos, valida stock, descuenta stock, guarda la compra y vacía el carrito.
// Si algo falla se deshace todo (ROLLBACK).
export async function crearDesdeCarrito(idUsuario) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: items } = await client.query(
      `SELECT c.codigo, c.cantidad, c.metodo_envio, p.nombre, p.precio_venta, p.stock
         FROM carrito_item c
         JOIN productos p ON p.codigo = c.codigo
        WHERE c.id_usuario = $1
        ORDER BY c.codigo
          FOR UPDATE OF p`,
      [idUsuario]
    );
    if (items.length === 0) throw new AppError(400, 'El carrito está vacío.');

    const sinStock = items.find((i) => i.cantidad > i.stock);
    if (sinStock) throw new AppError(409, `No hay stock suficiente de ${sinStock.nombre}`);

    const subtotal = redondear(items.reduce((s, i) => s + Number(i.precio_venta) * i.cantidad, 0));
    const iva = redondear(subtotal * IVA);
    const hayDespacho = items.some((i) => i.metodo_envio === 'despacho');
    const envio = hayDespacho ? COSTO_DESPACHO : 0;
    const total = redondear(subtotal + iva + envio);

    const { rows } = await client.query(
      `INSERT INTO compras (id_usuario, subtotal, iva, envio, total, metodo_envio)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_compra`,
      [idUsuario, subtotal, iva, envio, total, hayDespacho ? 'despacho' : 'retiro']
    );
    const idCompra = rows[0].id_compra;

    for (const i of items) {
      await client.query(
        `INSERT INTO detalle_compra (id_compra, codigo, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [idCompra, i.codigo, i.cantidad, i.precio_venta]
      );
      await client.query('UPDATE productos SET stock = stock - $1 WHERE codigo = $2', [i.cantidad, i.codigo]);
    }

    await client.query('DELETE FROM carrito_item WHERE id_usuario = $1', [idUsuario]);
    await client.query('COMMIT');
    return buscarPorId(idCompra);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}