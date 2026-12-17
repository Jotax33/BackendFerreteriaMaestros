import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import pool from '../config/db.js';
import { crearUsuario, crearProducto, limpiar, auth } from './helpers/fixtures.js';

const contacto = '/api/v1/contacto';
const productos = '/api/v1/productos';
const mensaje = {nombre:' Ana Pérez ',email:' ANA@GMAIL.COM ',mensaje:' Necesito una cotización. '};
const datos = {codigo:'P2',nombre:'Taladro',categoria:'Herramientas',precio_compra:500,precio_venta:1200,stock:8,stock_minimo:3,destacado:true};
let admin, cliente;
beforeEach(async () => {
  await limpiar();
  admin = await crearUsuario(1);
  cliente = await crearUsuario(4);
  await crearProducto('P1',3);
});

describe('Juan · contacto', () => {
  it('guarda el mensaje normalizado y lo lista como administrador', async () => {
    expect((await request(app).post(contacto).send(mensaje)).status).toBe(201);
    const r = await request(app).get(contacto).set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body).toEqual([expect.objectContaining({nombre:'Ana Pérez',email:'ana@gmail.com',mensaje:'Necesito una cotización.'})]);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM mensajes_contacto')).rows[0].n).toBe(1);
  });
  it.each([{nombre:'a'},{email:'mal'},{mensaje:'corto'},{nombre:'x'.repeat(101)},{mensaje:'x'.repeat(1001)}])('rechaza datos inválidos sin insertar (%j)', async cambios => {
    expect((await request(app).post(contacto).send({...mensaje,...cambios})).status).toBe(400);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM mensajes_contacto')).rows[0].n).toBe(0);
  });
  it('listar mensajes requiere token y rol admin', async () => {
    expect((await request(app).get(contacto)).status).toBe(401);
    expect((await request(app).get(contacto).set(auth(cliente))).status).toBe(403);
  });
});

describe('Juan · catálogo y stock crítico', () => {
  it('lee productos públicos y devuelve 404 si no existe', async () => {
    const r = await request(app).get(productos);
    expect(r.status).toBe(200);
    expect(r.body).toEqual([expect.objectContaining({codigo:'P1',stock:3})]);
    expect((await request(app).get(productos+'/NO')).status).toBe(404);
  });
  it('admin crea destacado, actualiza stock y elimina el producto', async () => {
    const c = await request(app).post(productos).set(auth(admin)).send(datos);
    expect(c.status).toBe(201);
    expect(c.body.producto).toMatchObject({codigo:'P2',destacado:true,stock:8});
    const e = await request(app).put(productos+'/P2').set(auth(admin)).send({stock:2,destacado:false});
    expect(e.status).toBe(200);
    expect(e.body.producto).toMatchObject({stock:2,destacado:false});
    expect((await request(app).delete(productos+'/P2').set(auth(admin))).status).toBe(200);
    expect((await request(app).get(productos+'/P2')).status).toBe(404);
  });
  it('impide código duplicado, categoría inexistente, stock negativo y destacados no booleanos', async () => {
    for (const [cambios,status] of [[{codigo:'P1'},409],[{categoria:'Inexistente'},400],[{stock:-1},400],[{destacado:'sí'},400]]) {
      expect((await request(app).post(productos).set(auth(admin)).send({...datos,...cambios})).status).toBe(status);
    }
    expect((await request(app).put(productos+'/P1').set(auth(admin)).send({stock:1.5})).status).toBe(400);
  });
  it('cliente no puede crear, editar ni borrar el catálogo', async () => {
    expect((await request(app).post(productos).send(datos)).status).toBe(401);
    expect((await request(app).post(productos).set(auth(cliente)).send(datos)).status).toBe(403);
    expect((await request(app).put(productos+'/P1').set(auth(cliente)).send({stock:2})).status).toBe(403);
    expect((await request(app).delete(productos+'/P1').set(auth(cliente))).status).toBe(403);
  });
  it('stock igual al mínimo es crítico y stock mayor al mínimo no lo es', async () => {
    await crearProducto('P2',4);
    const r = await request(app).get('/api/v1/reportes/criticos').set(auth(admin));
    expect(r.status).toBe(200);
    expect(r.body.map(p=>p.codigo)).toEqual(['P1']);
  });
});
