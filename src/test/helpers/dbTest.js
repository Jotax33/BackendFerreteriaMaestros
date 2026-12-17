import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';

let instancia;
async function crearBase() {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL('./productos.sql', import.meta.url), 'utf8'));
    for (const archivo of ['crear_roles_usuarios.sql', 'carrito_compras.sql', 'migracion_eft.sql']) {
      await db.exec(await readFile(new URL('../../bd/' + archivo, import.meta.url), 'utf8'));
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
export async function iniciarBase() {
  instancia ??= crearBase();
  return instancia;
}
async function query(sql, params = []) {
  const db = await iniciarBase();
  const resultado = await db.query(sql, params);
  return { rows: resultado.rows, rowCount: resultado.affectedRows ?? resultado.rows.length };
}
const pool = {
  query,
  // Una sola conexión embebida; las pruebas se ejecutan secuencialmente por archivo.
  async connect() {
    await iniciarBase();
    return { query, release() {} };
  },
  async end() {
    if (!instancia) return;
    const db = await instancia;
    instancia = undefined;
    await db.close();
  },
};
export default pool;
