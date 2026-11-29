import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../app.js';
import pool from '../config/db.js';

const PASS = 'Clave1234';
const correos = {
  admin: 'test.admin@maestros.cl',
  cliente: 'test.cliente@gmail.com',
  otro: 'test.otro@gmail.com',
  nuevoAdmin: 'test.nuevo.admin@maestros.cl',
};
let tokenAdmin, tokenCliente, idCliente, idOtro, idAdmin;

async function loginToken(email) {
  const r = await request(app).post('/api/auth/login').send({ email, password: PASS });
  return r.body.accessToken;
}

beforeAll(async () => {
  const hash = await bcrypt.hash(PASS, 4);
  await pool.query('DELETE FROM usuarios WHERE email LIKE $1', ['test.%']);
  const ins = (n, e, rol) => pool.query(
    'INSERT INTO usuarios (nombre,email,password_hash,rol_id) VALUES ($1,$2,$3,$4) RETURNING id', [n, e, hash, rol]);
  idAdmin = (await ins('Admin Test', correos.admin, 1)).rows[0].id;
  idCliente = (await ins('Cliente Test', correos.cliente, 4)).rows[0].id;
  idOtro = (await ins('Otro Test', correos.otro, 4)).rows[0].id;
  tokenAdmin = await loginToken(correos.admin);
  tokenCliente = await loginToken(correos.cliente);
});

afterAll(async () => {
  await pool.query('DELETE FROM usuarios WHERE email LIKE $1', ['test.%']);
  await pool.end();
});

const conToken = (t) => ({ Authorization: `Bearer ${t}` });

describe('login y /me (token compatible)', () => {
  it('login devuelve accessToken y usuario', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: correos.admin, password: PASS });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.tokenType).toBe('Bearer');
    expect(r.body.usuario.rol).toBe('Administrador');
    expect(r.body.usuario.password_hash).toBeUndefined();
  });
  it('clave incorrecta -> 401', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: correos.admin, password: 'mala' });
    expect(r.status).toBe(401);
  });
  it('/me sin token -> 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });
  it('/me con token inválido -> 401', async () => {
    const r = await request(app).get('/api/auth/me').set(conToken('basura'));
    expect(r.status).toBe(401);
  });
  it('/me con token válido devuelve el perfil sin hash', async () => {
    const r = await request(app).get('/api/auth/me').set(conToken(tokenCliente));
    expect(r.status).toBe(200);
    expect(r.body.email).toBe(correos.cliente);
    expect(r.body.rol).toBe('Cliente registrado');
    expect(r.body.password_hash).toBeUndefined();
  });
});

describe('registro público', () => {
  it('crea cliente, rechaza @maestros.cl y correo duplicado', async () => {
    const ok = await request(app).post('/api/auth/register')
      .send({ nombre: 'Reg Test', email: 'test.reg@gmail.com', password: PASS, telefono: '912345678' });
    expect(ok.status).toBe(201);
    expect(ok.body.usuario.rol).toBe('Cliente registrado');
    const bloq = await request(app).post('/api/auth/register')
      .send({ nombre: 'Falso Admin', email: 'test.falso@maestros.cl', password: PASS });
    expect(bloq.status).toBe(400);
    const dup = await request(app).post('/api/auth/register')
      .send({ nombre: 'Reg Test', email: 'test.reg@gmail.com', password: PASS });
    expect(dup.status).toBe(409);
  });
  it('no permite elegir rol al registrarse (siempre cliente)', async () => {
    const r = await request(app).post('/api/auth/register')
      .send({ nombre: 'Quiero Admin', email: 'test.quiero@gmail.com', password: PASS, rol_id: 1 });
    expect(r.status).toBe(201);
    expect(r.body.usuario.rol_id).toBe(4);
  });
});

describe('roles y rutas protegidas (401/403)', () => {
  it('listar usuarios: sin token 401, cliente 403, admin 200', async () => {
    expect((await request(app).get('/api/usuarios')).status).toBe(401);
    expect((await request(app).get('/api/usuarios').set(conToken(tokenCliente))).status).toBe(403);
    const a = await request(app).get('/api/usuarios').set(conToken(tokenAdmin));
    expect(a.status).toBe(200);
    expect(Array.isArray(a.body)).toBe(true);
  });
  it('un cliente no puede ver ni editar a otro usuario', async () => {
    expect((await request(app).get(`/api/usuarios/${idOtro}`).set(conToken(tokenCliente))).status).toBe(403);
    const p = await request(app).put(`/api/usuarios/${idOtro}`).set(conToken(tokenCliente)).send({ nombre: 'Hack' });
    expect(p.status).toBe(403);
  });
  it('un cliente puede ver y editar lo suyo pero no su rol', async () => {
    expect((await request(app).get(`/api/usuarios/${idCliente}`).set(conToken(tokenCliente))).status).toBe(200);
    const p = await request(app).put(`/api/usuarios/${idCliente}`).set(conToken(tokenCliente))
      .send({ nombre: 'Nuevo Nombre', telefono: '987654321' });
    expect(p.status).toBe(200);
    expect(p.body.usuario.nombre).toBe('Nuevo Nombre');
    const r = await request(app).put(`/api/usuarios/${idCliente}`).set(conToken(tokenCliente)).send({ rol_id: 1 });
    expect(r.status).toBe(403);
  });
  it('un cliente no puede crear usuarios ni cambiar roles', async () => {
    const c = await request(app).post('/api/usuarios').set(conToken(tokenCliente))
      .send({ nombre: 'Intruso', email: 'test.intruso@maestros.cl', password: PASS, rol_id: 1 });
    expect(c.status).toBe(403);
    const r = await request(app).patch(`/api/usuarios/${idCliente}/rol`).set(conToken(tokenCliente)).send({ rol_id: 1 });
    expect(r.status).toBe(403);
  });
  it('un cliente no puede tomar un correo @maestros.cl', async () => {
    const r = await request(app).put(`/api/usuarios/${idCliente}`).set(conToken(tokenCliente))
      .send({ email: 'test.cliente@maestros.cl' });
    expect(r.status).toBe(400);
  });
});

describe('POST administrativo y regla @maestros.cl', () => {
  it('admin crea administrador con correo @maestros.cl', async () => {
    const r = await request(app).post('/api/usuarios').set(conToken(tokenAdmin))
      .send({ nombre: 'Nuevo Admin', email: correos.nuevoAdmin, password: PASS, rol_id: 1 });
    expect(r.status).toBe(201);
    expect(r.body.usuario.rol).toBe('Administrador');
  });
  it('admin NO puede crear administrador con otro dominio', async () => {
    const r = await request(app).post('/api/usuarios').set(conToken(tokenAdmin))
      .send({ nombre: 'Admin Gmail', email: 'test.adminmalo@gmail.com', password: PASS, rol_id: 1 });
    expect(r.status).toBe(400);
  });
  it('admin puede crear vendedor con gmail', async () => {
    const r = await request(app).post('/api/usuarios').set(conToken(tokenAdmin))
      .send({ nombre: 'Vendedor Uno', email: 'test.vendedor@gmail.com', password: PASS, rol_id: 2 });
    expect(r.status).toBe(201);
  });
  it('no se puede ascender a admin a alguien con correo gmail', async () => {
    const r = await request(app).patch(`/api/usuarios/${idOtro}/rol`).set(conToken(tokenAdmin)).send({ rol_id: 1 });
    expect(r.status).toBe(400);
  });
  it('rol_id inválido -> 400 y correo duplicado -> 409', async () => {
    const a = await request(app).post('/api/usuarios').set(conToken(tokenAdmin))
      .send({ nombre: 'Rol Malo', email: 'test.rolmalo@gmail.com', password: PASS, rol_id: 9 });
    expect(a.status).toBe(400);
    const b = await request(app).post('/api/usuarios').set(conToken(tokenAdmin))
      .send({ nombre: 'Duplicado', email: correos.cliente, password: PASS, rol_id: 4 });
    expect(b.status).toBe(409);
  });
  it('la BD también rechaza un admin sin @maestros.cl (CHECK)', async () => {
    await expect(pool.query(
      "INSERT INTO usuarios (nombre,email,password_hash,rol_id) VALUES ('X','test.check@gmail.com','h',1)"
    )).rejects.toMatchObject({ code: '23514' });
  });
});

describe('cuenta desactivada / eliminada pierde acceso de inmediato', () => {
  it('desactivar al cliente invalida su token existente', async () => {
    const d = await request(app).put(`/api/usuarios/${idCliente}`).set(conToken(tokenAdmin)).send({ activo: false });
    expect(d.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(conToken(tokenCliente))).status).toBe(401);
  });
  it('el admin no puede eliminarse ni quitarse el rol a sí mismo', async () => {
    expect((await request(app).delete(`/api/usuarios/${idAdmin}`).set(conToken(tokenAdmin))).status).toBe(400);
    const r = await request(app).patch(`/api/usuarios/${idAdmin}/rol`).set(conToken(tokenAdmin)).send({ rol_id: 4 });
    expect(r.status).toBe(400);
  });
  it('admin elimina a otro usuario y luego recibe 404', async () => {
    expect((await request(app).delete(`/api/usuarios/${idOtro}`).set(conToken(tokenAdmin))).status).toBe(200);
    expect((await request(app).delete(`/api/usuarios/${idOtro}`).set(conToken(tokenAdmin))).status).toBe(404);
  });
});
