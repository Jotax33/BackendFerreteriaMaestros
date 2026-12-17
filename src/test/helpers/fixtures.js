import bcrypt from 'bcrypt';
import { firmarToken } from '../../config/jwt.js';
import pool from '../../config/db.js';

export async function crearUsuario(rolId, nombre = 'Persona prueba') {
  const dominio = rolId === 1 ? 'maestros.cl' : 'gmail.com';
  const email = 'fixture.' + crypto.randomUUID() + '@' + dominio;
  const hash = await bcrypt.hash('ClaveDemo123', 4);
  const { rows: [u] } = await pool.query(
    'INSERT INTO usuarios (nombre,email,password_hash,rol_id) VALUES ($1,$2,$3,$4) RETURNING id,email,nombre',
    [nombre,email,hash,rolId]
  );
  const roles = {1:'Administrador',2:'Vendedor',3:'Contratista',4:'Cliente registrado'};
  return {...u, token: firmarToken({...u, rol: roles[rolId]})};
}
export const auth = u => ({ Authorization: 'Bearer ' + u.token });
export async function crearProducto(codigo = 'P1', stock = 10, precio = 1000, categoria = 'Herramientas') {
  await pool.query('INSERT INTO categorias(nombre) VALUES ($1) ON CONFLICT DO NOTHING',[categoria]);
  await pool.query(
    'INSERT INTO productos(codigo,nombre,categoria,precio_compra,precio_venta,stock,stock_minimo) VALUES ($1,$2,$3,500,$4,$5,3)',
    [codigo,'Producto '+codigo,categoria,precio,stock]);
}
export async function stockDe(codigo) {
  return (await pool.query('SELECT stock FROM productos WHERE codigo = $1',[codigo])).rows[0].stock;
}
export async function limpiar() {
  await pool.query('TRUNCATE carrito_item, detalle_compra, compras, producto_visto, mensajes_contacto, productos, categorias, usuarios RESTART IDENTITY CASCADE');
}
