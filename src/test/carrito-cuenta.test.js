import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import pool from '../config/db.js';
import { crearUsuario, crearProducto, limpiar, auth, stockDe } from './helpers/fixtures.js';

const carrito='/api/v1/carrito', compras='/api/v1/compras', cuenta='/api/v1/cuenta-corriente';
let admin,cliente,otro;
beforeEach(async () => {
  await limpiar();
  admin=await crearUsuario(1);
  cliente=await crearUsuario(4);
  otro=await crearUsuario(4);
  await crearProducto();
});
const agregar = (cantidad=1, cambios={}) => request(app).post(carrito+'/items').set(auth(cliente)).send({codigo:'P1',cantidad,...cambios});
const listar = (u=cliente) => request(app).get(carrito).set(auth(u));
const pagar = () => request(app).post(compras).set(auth(cliente)).send({forma_pago:'cuenta_corriente'});
const habilitar = limite => request(app).patch(cuenta+'/'+cliente.id).set(auth(admin)).send({habilitado:true,limite_credito:limite});
const miCuenta = () => request(app).get(cuenta+'/mi').set(auth(cliente));

describe('Isahac · carrito', () => {
  it('requiere login y el carrito es privado', async () => {
    expect((await request(app).get(carrito)).status).toBe(401);
    expect((await agregar(2)).status).toBe(201);
    expect((await listar(otro)).body).toEqual([]);
    expect((await listar()).body[0]).toMatchObject({codigo:'P1',cantidad:2,precio:1000,envio:'retiro'});
  });
  it('sumar no excede stock y conserva el método de entrega', async () => {
    expect((await agregar(3,{metodo_envio:'despacho'})).status).toBe(201);
    expect((await agregar(2)).body[0]).toMatchObject({cantidad:5,envio:'despacho'});
    expect((await agregar(6)).status).toBe(409);
    expect((await listar()).body[0].cantidad).toBe(5);
    expect(await stockDe('P1')).toBe(10);
  });
  it.each([0,-1,1.5,'abc'])('rechaza cantidad inválida %s', async cantidad => {
    expect((await agregar(cantidad)).status).toBe(400);
    expect((await listar()).body).toEqual([]);
  });
  it('rechaza código inexistente, envío inválido y código ausente', async () => {
    expect((await agregar(1,{codigo:'NO'})).status).toBe(404);
    expect((await agregar(1,{metodo_envio:'otro'})).status).toBe(400);
    expect((await agregar(1,{codigo:''})).status).toBe(400);
  });
  it('modifica cantidad, método, quita un ítem con cero y vacía carrito', async () => {
    await agregar(2);
    const patch = (ruta,datos) => request(app).patch(carrito+ruta).set(auth(cliente)).send(datos);
    expect((await patch('/items/P1',{cantidad:11})).status).toBe(409);
    expect((await patch('/items/P1',{cantidad:4})).body[0].cantidad).toBe(4);
    expect((await patch('/items/P1/envio',{metodo_envio:'despacho'})).body[0].envio).toBe('despacho');
    expect((await patch('/items/P1/envio',{metodo_envio:'x'})).status).toBe(400);
    expect((await patch('/items/P1',{cantidad:0})).body).toEqual([]);
    expect((await request(app).delete(carrito+'/items/P1').set(auth(cliente))).status).toBe(404);
    await agregar();
    expect((await request(app).delete(carrito+'/items/P1').set(auth(cliente))).body).toEqual([]);
    await agregar();
    expect((await request(app).delete(carrito).set(auth(cliente))).body).toEqual([]);
  });
  it('si el stock cambia antes de finalizar, la transacción revierte y conserva carrito', async () => {
    await agregar(4);
    await pool.query("UPDATE productos SET stock=2 WHERE codigo='P1'");
    const r = await request(app).post(compras).set(auth(cliente)).send({});
    expect(r.status).toBe(409);
    expect((await listar()).body[0].cantidad).toBe(4);
    expect(await stockDe('P1')).toBe(2);
    expect((await request(app).get(compras).set(auth(cliente))).body).toEqual([]);
  });
});
describe('Isahac · cuenta corriente y cancelación', () => {
  it('cliente sin crédito no puede comprar a crédito', async () => {
    await agregar();
    expect((await pagar()).status).toBe(403);
    expect(await stockDe('P1')).toBe(10);
    expect((await listar()).body).toHaveLength(1);
  });
  it('admin habilita crédito, compra genera deuda y exceso no crea pedido', async () => {
    expect((await habilitar(1500)).status).toBe(200);
    await agregar();
    const r = await pagar();
    expect(r.status).toBe(201);
    expect(r.body.compra).toMatchObject({forma_pago:'cuenta_corriente',pago_pendiente:true,total:1190});
    expect((await miCuenta()).body).toMatchObject({habilitado:true,limite:1500,saldo:1190,disponible:310});
    await agregar();
    expect((await pagar()).status).toBe(409);
    expect(await stockDe('P1')).toBe(9);
    expect((await listar()).body).toHaveLength(1);
    const pago = await request(app).post(cuenta+'/'+cliente.id+'/pago').set(auth(admin));
    expect(pago.body).toMatchObject({compras_saldadas:1,monto:1190});
    expect((await miCuenta()).body).toMatchObject({saldo:0,disponible:1500,pendientes:[]});
    expect((await request(app).get(compras+'/'+r.body.compra.id).set(auth(cliente))).body.pago_pendiente).toBe(false);
    expect((await request(app).post(cuenta+'/'+cliente.id+'/pago').set(auth(admin))).status).toBe(404);
  });
  it('cancelar devuelve stock exactamente una vez y libera crédito', async () => {
    await habilitar(10000);
    await agregar(2);
    const c=(await pagar()).body.compra;
    expect(await stockDe('P1')).toBe(8);
    const ruta=compras+'/'+c.id+'/estado';
    expect((await request(app).patch(ruta).set(auth(admin)).send({estado:'cancelado'})).status).toBe(200);
    expect(await stockDe('P1')).toBe(10);
    expect((await miCuenta()).body.saldo).toBe(0);
    expect((await request(app).patch(ruta).set(auth(admin)).send({estado:'cancelado'})).status).toBe(409);
    expect(await stockDe('P1')).toBe(10);
  });
  it('solo admin configura o abona crédito; los valores inválidos se rechazan', async () => {
    expect((await habilitar(0)).status).toBe(400);
    expect((await habilitar(-10)).status).toBe(400);
    expect((await request(app).patch(cuenta+'/'+cliente.id).set(auth(cliente)).send({habilitado:true,limite_credito:1000})).status).toBe(403);
    expect((await request(app).post(cuenta+'/'+cliente.id+'/pago').set(auth(otro))).status).toBe(403);
    expect((await request(app).patch(cuenta+'/'+admin.id).set(auth(admin)).send({habilitado:true,limite_credito:1000})).status).toBe(404);
    expect((await request(app).get(cuenta).set(auth(admin))).body).toHaveLength(2);
    expect((await request(app).get(cuenta).set(auth(cliente))).status).toBe(403);
  });
});
