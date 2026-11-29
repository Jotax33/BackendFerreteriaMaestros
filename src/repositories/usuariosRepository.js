import pool from '../config/db.js';

const BASE = `
  SELECT u.id, u.nombre, u.email, u.telefono, u.activo, u.creado_en, u.rol_id, r.nombre AS rol
  FROM usuarios u JOIN roles r ON r.id = u.rol_id`;

export async function buscarPorId(id) {
  const { rows } = await pool.query(`${BASE} WHERE u.id = $1`, [id]);
  return rows[0];
}

export async function buscarPorEmail(email) {
  const { rows } = await pool.query(`${BASE} WHERE u.email = $1`, [email]);
  return rows[0];
}

export async function buscarConHash(email) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.email, u.telefono, u.activo, u.rol_id, u.password_hash, r.nombre AS rol
     FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE u.email = $1`, [email]);
  return rows[0];
}

export async function listar() {
  const { rows } = await pool.query(`${BASE} ORDER BY u.id`);
  return rows;
}

export async function crear({ nombre, email, telefono, hash, rolId }) {
  const { rows } = await pool.query(
    `INSERT INTO usuarios (nombre, email, telefono, password_hash, rol_id, activo)
     VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
    [nombre, email, telefono ?? null, hash, rolId]);
  return buscarPorId(rows[0].id);
}

export async function actualizar(id, { nombre, email, telefono, hash, rolId, activo }) {
  await pool.query(
    `UPDATE usuarios
     SET nombre = $1, email = $2, telefono = $3,
         password_hash = COALESCE($4, password_hash), rol_id = $5, activo = $6
     WHERE id = $7`,
    [nombre, email, telefono, hash ?? null, rolId, activo, id]);
  return buscarPorId(id);
}

export async function eliminar(id) {
  const { rows } = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING id, email', [id]);
  return rows[0];
}
