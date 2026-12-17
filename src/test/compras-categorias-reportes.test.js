import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import pool from '../config/db.js';
import { crearUsuario, crearProducto, limpiar, auth, stockDe } from './helpers/fixtures.js';

const compras = '/api/v1/compras';
const categorias = '/api/v1/categorias';
const reportes = '/api/v1/reportes';
let admin, vendedor, cliente, otro;
beforeEach(async () => {
  await limpiar();
  admin = await crearUsuario(1);
  vendedor = await crearUsuario(2);
  cliente = await crearUsuario(4);
  otro = await crearUsuario(4);
  await crearProducto();
});
async function agregar(envio='retiro', cantidad=2) {
  const r = await request(app).post('/api/v1/carrito/items').set(auth(cliente)).send({codigo:'P1',cantidad,metodo_envio:envio});
  expect(r.status).toBe(201);
}
async function comprar(datos = {}) {
  return request(app).post(compras).set(auth(cliente)).send(datos);
}
const cambiar = (id,estado,u=vendedor) => request(app).patch(compras+'/'+id+'/estado').set(auth(u)).send({estado});
describe('Matías · categorías', () => {
  it('crea, lista, renombra y elimina una categoría sin productos', async () => {
    const c = await request(app).post(categorias).set(auth(admin)).send({nombre:' Pinturas '});
    expect(c.status).toBe(201);
    const id = c.body.categoria.id;
    expect((await request(app).get(categorias)).body).toContainEqual({id,nombre:'Pinturas',productos:0});
    const e = await request(app).put(categorias+'/'+id).set(auth(admin)).send({nombre:'Barnices'});
    expect(e.body.categoria).toMatchObject({id,nombre:'Barnices',productos:0});
    expect((await request(app).delete(categorias+'/'+id).set(auth(admin))).status).toBe(200);
    expect((await request(app).delete(categorias+'/'+id).set(auth(admin))).status).toBe(404);
  });
  it('renombrar actualiza productos y eliminar categoría ocupada devuelve 409', async () => {
    const id = (await request(app).get(categorias)).body[0].id;
    const e = await request(app).put(categorias+'/'+id).set(auth(admin)).send({nombre:'Materiales'});
    expect(e.status).toBe(200);
    expect(e.body.categoria.productos).toBe(1);
    expect((await pool.query("SELECT categoria FROM productos WHERE codigo='P1'")).rows[0].categoria).toBe('Materiales');
    expect((await request(app).delete(categorias+'/'+id).set(auth(admin))).status).toBe(409);
  });
  it('rechaza categoría repetida, nombre corto y modificación sin permisos', async () => {
    for(const [nombre,status] of [['herramientas',409],['x',400]]) {
      expect((await request(app).post(categorias).set(auth(admin)).send({nombre})).status).toBe(status);
    }
    expect((await request(app).post(categorias).set(auth(cliente)).send({nombre:'Pintura'})).status).toBe(403);
    expect((await request(app).put(categorias+'/999').set(auth(admin)).send({nombre:'Pintura'})).status).toBe(404);
  });
});
describe('Matías · despacho, compra y estados', () => {
  it('el carrito vacío no crea pedido', async () => {
    expect((await comprar()).status).toBe(400);
    expect((await request(app).get(compras).set(auth(cliente))).body).toEqual([]);
  });
  it('sin dirección o fuera de cobertura no descuenta stock ni borra el carrito', async () => {
    await agregar('despacho');
    expect((await comprar()).status).toBe(400);
    expect((await comprar({direccion:'Calle 123',comuna:'Santiago'})).status).toBe(422);
    expect(await stockDe('P1')).toBe(10);
    expect((await request(app).get('/api/v1/carrito').set(auth(cliente))).body[0].cantidad).toBe(2);
    expect((await request(app).get(compras).set(auth(cliente))).body).toEqual([]);
  });
  it('despacho válido calcula IVA, envío y total; cambia de estado y consulta comprobante', async () => {
    await agregar('despacho');
    const r = await comprar({direccion:'Calle 123',comuna:'La Serena'});
    expect(r.status).toBe(201);
    const c = r.body.compra;
    expect(c).toMatchObject({subtotal:2000,iva:380,envio:3990,total:6370,estado:'recibido',metodo_envio:'despacho',pago_pendiente:false});
    expect(c.items).toEqual([expect.objectContaining({codigo:'P1',cantidad:2,precio:1000})]);
    expect(await stockDe('P1')).toBe(8);
    expect((await request(app).get('/api/v1/carrito').set(auth(cliente))).body).toEqual([]);
    expect((await cambiar(c.id,'entregado')).status).toBe(409);
    expect((await cambiar(c.id,'en_preparacion',cliente)).status).toBe(403);
    expect((await cambiar(c.id,'en_preparacion')).body.estado).toBe('en_preparacion');
    expect((await cambiar(c.id,'listo_retiro')).status).toBe(409);
    expect((await cambiar(c.id,'despachado')).body.estado).toBe('despachado');
    expect((await cambiar(c.id,'entregado')).body.estado).toBe('entregado');
    expect((await cambiar(c.id,'cancelado')).status).toBe(409);
    expect((await request(app).get(compras+'/'+c.id).set(auth(cliente))).body.estado).toBe('entregado');
    expect((await request(app).get(compras+'/'+c.id).set(auth(otro))).status).toBe(403);
    expect((await request(app).get(compras+'/usuario/'+cliente.id).set(auth(admin))).body[0].id).toBe(c.id);
    expect((await request(app).get(compras+'/gestion?estado=entregado').set(auth(vendedor))).body[0].id).toBe(c.id);
  });
  it('retiro permite listo_retiro, no despachado', async () => {
    await agregar();
    const c = (await comprar()).body.compra;
    expect(c).toMatchObject({envio:0,total:2380,metodo_envio:'retiro'});
    expect((await cambiar(c.id,'en_preparacion')).status).toBe(200);
    expect((await cambiar(c.id,'despachado')).status).toBe(409);
    expect((await cambiar(c.id,'listo_retiro')).body.estado).toBe('listo_retiro');
    expect((await cambiar(c.id,'entregado')).body.estado).toBe('entregado');
  });
  it('gestión exige rol y valida filtros e ID', async () => {
    expect((await request(app).get(compras+'/gestion')).status).toBe(401);
    expect((await request(app).get(compras+'/gestion').set(auth(cliente))).status).toBe(403);
    expect((await request(app).get(compras+'/gestion?estado=x').set(auth(vendedor))).status).toBe(400);
    expect((await cambiar(999,'en_preparacion')).status).toBe(404);
    expect((await cambiar(999,'x')).status).toBe(400);
    expect((await request(app).get(compras+'/cobertura').set(auth(cliente))).body.comunas).toEqual(['La Serena','Coquimbo']);
  });
});
describe('Matías · reportes', () => {
  it('reportes agregan ventas y excluyen cancelaciones', async () => {
    await agregar();
    const c = (await comprar()).body.compra;
    await agregar('retiro',1);
    const cancelada = (await comprar()).body.compra;
    expect((await cambiar(cancelada.id,'cancelado')).status).toBe(200);
    const ventas = await request(app).get(reportes+'/ventas?desde=2000-01-01&hasta=2099-12-31&agrupar=day').set(auth(admin));
    expect(ventas.status).toBe(200);
    expect(ventas.body).toEqual([expect.objectContaining({compras:1,total:c.total})]);
    expect((await request(app).get(reportes+'/mas-vendidos?limite=1').set(auth(admin))).body).toEqual([expect.objectContaining({codigo:'P1',unidades:2,monto:2000})]);
    expect((await request(app).get(reportes+'/compras-por-cliente').set(auth(admin))).body).toEqual([expect.objectContaining({id:cliente.id,compras:1,total:c.total})]);
  });
  it('reportes son admin y validan rango de fechas', async () => {
    expect((await request(app).get(reportes+'/ventas').set(auth(vendedor))).status).toBe(403);
    expect((await request(app).get(reportes+'/ventas?desde=mal').set(auth(admin))).status).toBe(400);
    expect((await request(app).get(reportes+'/ventas?desde=2026-12-31&hasta=2026-01-01').set(auth(admin))).status).toBe(400);
  });
});
