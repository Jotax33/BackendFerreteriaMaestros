import 'dotenv/config';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';

// Crea (una sola vez) el administrador inicial. La clave sale de ADMIN_PASSWORD en .env.
async function crearAdminInicial() {
  const nombre = 'Administrador Maestros';
  const email = 'admin@maestros.cl';
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 6) {
    console.error('Define ADMIN_PASSWORD (mínimo 6 caracteres) en el .env antes de ejecutar este script.');
    process.exit(1);
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol_id, activo)
       VALUES ($1, $2, $3, 1, true)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, nombre, email, rol_id`,
      [nombre, email, hash]);

    console.log(rows.length ? ['Administrador creado:', rows[0]] : 'El administrador ya existía.');
  } catch (error) {
    console.error('Error al crear el administrador:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

crearAdminInicial();
