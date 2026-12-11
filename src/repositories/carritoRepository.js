import pool from '../config/db.js';

// Devuelve el carrito con la misma forma que usa el frontend:
// { codigo, nombre, precio, cantidad, envio, stock }
export async function listar(idUsuario) {
  const { rows } = await pool.query(
    `SELECT c.codigo, p.nombre, p.precio_venta AS precio, c.cantidad,
            c.metodo_envio AS envio, p.stock
       FROM carrito_item c
       JOIN productos p ON p.codigo = c.codigo
      WHERE c.id_usuario = $1
      ORDER BY c.codigo`,
    [idUsuario]
  );
  return rows.map((r) => ({ ...r, precio: Number(r.precio) }));
}

export async function buscarItem(idUsuario, codigo) {
  const { rows } = await pool.query(
    'SELECT cantidad, metodo_envio FROM carrito_item WHERE id_usuario = $1 AND codigo = $2',
    [idUsuario, codigo]
  );
  return rows[0];
}

// Suma `cantidad` al producto. Si metodoEnvio es null conserva el método que ya tenía.
export async function agregar(idUsuario, codigo, cantidad, metodoEnvio) {
  await pool.query(
    `INSERT INTO carrito_item (id_usuario, codigo, cantidad, metodo_envio)
     VALUES ($1, $2, $3, COALESCE($4, 'retiro'))
     ON CONFLICT (id_usuario, codigo) DO UPDATE
       SET cantidad = carrito_item.cantidad + EXCLUDED.cantidad,
           metodo_envio = COALESCE($4, carrito_item.metodo_envio)`,
    [idUsuario, codigo, cantidad, metodoEnvio]
  );
}

export async function fijarCantidad(idUsuario, codigo, cantidad) {
  await pool.query(
    'UPDATE carrito_item SET cantidad = $3 WHERE id_usuario = $1 AND codigo = $2',
    [idUsuario, codigo, cantidad]
  );
}

export async function quitar(idUsuario, codigo) {
  const { rowCount } = await pool.query(
    'DELETE FROM carrito_item WHERE id_usuario = $1 AND codigo = $2',
    [idUsuario, codigo]
  );
  return rowCount > 0;
}

export async function vaciar(idUsuario) {
  await pool.query('DELETE FROM carrito_item WHERE id_usuario = $1', [idUsuario]);
}
export async function fijarEnvio(idUsuario, codigo, envio) {
  const { rowCount } = await pool.query(
    'UPDATE carrito_item SET metodo_envio = $3 WHERE id_usuario = $1 AND codigo = $2',
    [idUsuario, codigo, envio]
  );
  return rowCount > 0;
}