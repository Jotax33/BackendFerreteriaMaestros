import pool from '../config/db.js';
import { AppError } from '../utils/appError.js';
import { comunaConCobertura } from '../utils/despacho.js';

export const IVA = 0.19;
export const COSTO_DESPACHO = 3990;

export const TRANSICIONES = {
  recibido: ['en_preparacion', 'cancelado'],
  en_preparacion: ['despachado', 'listo_retiro', 'cancelado'],
  despachado: ['entregado'],
  listo_retiro: ['entregado'],
  entregado: [],
  cancelado: [],
};
export const ESTADOS = Object.keys(TRANSICIONES);

const redondear = (n) => Math.round(n * 100) / 100;

const SELECT_COMPRAS = `
  SELECT c.id_compra AS id, c.id_usuario, u.nombre AS cliente, u.email,
         c.fecha, c.subtotal, c.iva, c.envio, c.total, c.metodo_envio,
         c.estado, c.direccion, c.comuna, c.forma_pago, c.pago_pendiente,
         COALESCE(json_agg(json_build_object(
           'codigo', d.codigo,
           'nombre', p.nombre,
           'cantidad', d.cantidad,
           'precio', d.precio_unitario
         ) ORDER BY d.codigo), '[]') AS items
    FROM compras c
    JOIN usuarios u ON u.id = c.id_usuario
    JOIN detalle_compra d ON d.id_compra = c.id_compra
    JOIN productos p ON p.codigo = d.codigo`;
const GROUP = 'GROUP BY c.id_compra, u.id';

function formatear(r) {
  return {
    id: r.id,
    id_usuario: r.id_usuario,
    cliente: r.cliente,
    email: r.email,
    fecha: r.fecha,
    subtotal: Number(r.subtotal),
    iva: Number(r.iva),
    envio: Number(r.envio),
    total: Number(r.total),
    metodo_envio: r.metodo_envio,
    estado: r.estado,
    direccion: r.direccion,
    comuna: r.comuna,
    forma_pago: r.forma_pago,
    pago_pendiente: r.pago_pendiente,
    items: r.items.map((i) => ({ ...i, precio: Number(i.precio) })),
  };
}

export async function listarPorUsuario(idUsuario) {
  const { rows } = await pool.query(
    `${SELECT_COMPRAS} WHERE c.id_usuario = $1 ${GROUP} ORDER BY c.fecha DESC, c.id_compra DESC`,
    [idUsuario]
  );
  return rows.map(formatear);
}

export async function listarTodas(estado) {
  const params = estado ? [estado] : [];
  const where = estado ? 'WHERE c.estado = $1' : '';
  const { rows } = await pool.query(
    `${SELECT_COMPRAS} ${where} ${GROUP} ORDER BY c.fecha DESC, c.id_compra DESC`,
    params
  );
  return rows.map(formatear);
}

export async function buscarPorId(id) {
  const { rows } = await pool.query(`${SELECT_COMPRAS} WHERE c.id_compra = $1 ${GROUP}`, [id]);
  return rows[0] ? formatear(rows[0]) : undefined;
}

// Convierte el carrito en una compra, todo en una transacción:
// bloquea productos, valida stock, cobertura y crédito, descuenta stock,
// guarda la compra y vacía el carrito. Si algo falla se deshace todo (ROLLBACK).
export async function crearDesdeCarrito(idUsuario, { direccion, comuna, formaPago = 'contado' } = {}) {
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

    const hayDespacho = items.some((i) => i.metodo_envio === 'despacho');
    const dir = String(direccion ?? '').trim();
    const com = String(comuna ?? '').trim();
    if (hayDespacho) {
      if (!dir || !com) throw new AppError(400, 'Para despacho debes indicar dirección y comuna.');
      if (!comunaConCobertura(com)) {
        throw new AppError(422, 'No tenemos despacho a esa comuna. Elige retiro en tienda.');
      }
    }

    const subtotal = redondear(items.reduce((s, i) => s + Number(i.precio_venta) * i.cantidad, 0));
    const iva = redondear(subtotal * IVA);
    const envio = hayDespacho ? COSTO_DESPACHO : 0;
    const total = redondear(subtotal + iva + envio);

    if (formaPago === 'cuenta_corriente') {
      const { rows: [u] } = await client.query(
        'SELECT cuenta_corriente, limite_credito FROM usuarios WHERE id = $1 FOR UPDATE',
        [idUsuario]
      );
      if (!u?.cuenta_corriente) {
        throw new AppError(403, 'Tu cuenta no está habilitada para cuenta corriente.');
      }
      const { rows: [s] } = await client.query(
        `SELECT COALESCE(SUM(total), 0) AS saldo FROM compras
          WHERE id_usuario = $1 AND pago_pendiente AND estado <> 'cancelado'`,
        [idUsuario]
      );
      if (Number(s.saldo) + total > Number(u.limite_credito)) {
        throw new AppError(409, 'La compra supera tu límite de crédito.');
      }
    }

    const { rows } = await client.query(
      `INSERT INTO compras (id_usuario, subtotal, iva, envio, total, metodo_envio,
                            direccion, comuna, forma_pago, pago_pendiente)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id_compra`,
      [idUsuario, subtotal, iva, envio, total, hayDespacho ? 'despacho' : 'retiro',
       hayDespacho ? dir : null, hayDespacho ? com : null,
       formaPago, formaPago === 'cuenta_corriente']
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

// Cambia el estado del pedido respetando las transiciones válidas.
// Si se cancela, devuelve el stock.
export async function cambiarEstado(id, nuevo) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT estado, metodo_envio FROM compras WHERE id_compra = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError(404, 'Compra no encontrada.');
    const { estado, metodo_envio } = rows[0];

    if (!TRANSICIONES[estado].includes(nuevo)) {
      throw new AppError(409, `No se puede pasar de ${estado} a ${nuevo}.`);
    }
    if (nuevo === 'despachado' && metodo_envio !== 'despacho') {
      throw new AppError(409, 'Es retiro en tienda: usa listo_retiro.');
    }
    if (nuevo === 'listo_retiro' && metodo_envio !== 'retiro') {
      throw new AppError(409, 'Es despacho a domicilio: usa despachado.');
    }
    if (nuevo === 'cancelado') {
      await client.query(
        `UPDATE productos p SET stock = p.stock + d.cantidad
           FROM detalle_compra d WHERE d.id_compra = $1 AND d.codigo = p.codigo`, [id]);
    }
    await client.query(
      'UPDATE compras SET estado = $2, actualizado_en = NOW() WHERE id_compra = $1', [id, nuevo]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return buscarPorId(id);
}