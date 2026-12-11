import pool from '../config/db.js';

export const MAXIMO_VISTOS = 20;

export async function listar(idUsuario) {
  const { rows } = await pool.query(
    `SELECT codigo, visto_en FROM producto_visto
      WHERE id_usuario = $1
      ORDER BY visto_en DESC
      LIMIT $2`,
    [idUsuario, MAXIMO_VISTOS]
  );
  return rows;
}

// Registra (o actualiza la hora de) un producto visto. Devuelve false si el producto no existe.
export async function registrar(idUsuario, codigo) {
  const { rowCount } = await pool.query(
    `INSERT INTO producto_visto (id_usuario, codigo)
     SELECT $1, codigo FROM productos WHERE codigo = $2
     ON CONFLICT (id_usuario, codigo) DO UPDATE SET visto_en = NOW()`,
    [idUsuario, codigo]
  );
  return rowCount > 0;
}