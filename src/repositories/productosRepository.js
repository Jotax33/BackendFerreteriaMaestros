import pool from '../config/db.js';

export async function listar() {
  const { rows } = await pool.query('SELECT * FROM productos ORDER BY codigo');
  return rows;
}

export async function buscarPorCodigo(codigo) {
  const { rows } = await pool.query('SELECT * FROM productos WHERE codigo = $1', [codigo]);
  return rows[0];
}

export async function categoriaExiste(nombre) {
  const { rows } = await pool.query('SELECT 1 FROM categorias WHERE nombre = $1', [nombre]);
  return rows.length > 0;
}

export async function crear(p) {
  const { rows } = await pool.query(
    `INSERT INTO productos
      (codigo, nombre, categoria, subcategoria, marca, unidad, precio_compra, precio_venta, stock, stock_minimo, destacado)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      p.codigo,
      p.nombre,
      p.categoria,
      p.subcategoria ?? null,
      p.marca ?? null,
      p.unidad ?? 'unidad',
      Number(p.precio_compra),
      Number(p.precio_venta),
      Number(p.stock ?? 0),
      Number(p.stock_minimo ?? 0),
      Boolean(p.destacado),
    ]
  );
  return rows[0];
}

export async function actualizar(codigo, p) {
  const { rows } = await pool.query(
    `UPDATE productos
     SET nombre = $1,
         categoria = $2,
         subcategoria = $3,
         marca = $4,
         unidad = $5,
         precio_compra = $6,
         precio_venta = $7,
         stock = $8,
         stock_minimo = $9,
         destacado = $10
     WHERE codigo = $11
     RETURNING *`,
    [
      p.nombre,
      p.categoria,
      p.subcategoria ?? null,
      p.marca ?? null,
      p.unidad ?? 'unidad',
      Number(p.precio_compra),
      Number(p.precio_venta),
      Number(p.stock),
      Number(p.stock_minimo),
      Boolean(p.destacado),
      codigo,
    ]
  );
  return rows[0];
}

export async function eliminar(codigo) {
  const { rows } = await pool.query(
    'DELETE FROM productos WHERE codigo = $1 RETURNING *',
    [codigo]
  );
  return rows[0];
}