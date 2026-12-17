import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import pool from '../config/db.js';
import { firmarToken, verificarJwt, EXPIRA_SEGUNDOS } from '../config/jwt.js';
import { crearUsuario, crearProducto, auth, limpiar } from './helpers/fixtures.js';
import { comunaConCobertura } from '../utils/despacho.js';

let cliente,otro;
beforeEach(async()=>{await limpiar();cliente=await crearUsuario(4);otro=await crearUsuario(4);await crearProducto();});
describe('Común · seguridad y contratos',()=>{
  it('JWT firma HS256, incluye identificador y expira en cuatro horas',()=>{
    const token=firmarToken({id:cliente.id,email:cliente.email,rol:'Cliente registrado'});
    const decoded=verificarJwt(token);
    expect(decoded.sub).toBe(String(cliente.id));
    expect(decoded.rol).toBe('Cliente registrado');
    expect(decoded.exp-decoded.iat).toBe(EXPIRA_SEGUNDOS);
    expect(EXPIRA_SEGUNDOS).toBe(14400);
    expect(jwt.decode(token,{complete:true}).header.alg).toBe('HS256');
  });
  it('rechaza JWT expirado, firma distinta y token de cuenta desactivada',async()=>{
    const expirado=jwt.sign({},process.env.JWT_SECRET,{subject:String(cliente.id),expiresIn:-1});
    const ajeno=jwt.sign({},'secreto-no-valido',{subject:String(cliente.id)});
    for(const t of [expirado,ajeno]){
      expect((await request(app).get('/api/v1/auth/me').set('Authorization','Bearer '+t)).status).toBe(401);
    }
    await pool.query('UPDATE usuarios SET activo=false WHERE id=$1',[cliente.id]);
    expect((await request(app).get('/api/v1/auth/me').set(auth(cliente))).status).toBe(401);
  });
  it('cambio de rol por admin se aplica inmediatamente al token existente',async()=>{
    const admin=await crearUsuario(1);
    expect((await request(app).get('/api/v1/compras/gestion').set(auth(cliente))).status).toBe(403);
    const r=await request(app).patch('/api/v1/usuarios/'+cliente.id+'/rol').set(auth(admin)).send({rol_id:2});
    expect(r.status).toBe(200);
    expect((await request(app).get('/api/v1/auth/me').set(auth(cliente))).body.rol).toBe('Vendedor');
    expect((await request(app).get('/api/v1/compras/gestion').set(auth(cliente))).status).toBe(200);
  });
  it('valida registro inválido por nombre, correo, contraseña y teléfono', async()=>{
    const datos={nombre:'Usuario prueba',email:'fixture@gmail.com',password:'Clave123',telefono:'912345678'};
    for(const cambio of [{nombre:'a'},{email:'mal'},{password:'x'},{telefono:'abc'}]){
      expect((await request(app).post('/api/v1/auth/register').send({...datos,...cambio})).status).toBe(400);
    }
  });
  it('health y rutas inexistentes',async()=>{
    expect((await request(app).get('/health')).body).toEqual({estado:'ok'});
    expect((await request(app).get('/inexistente')).status).toBe(404);
    expect((await request(app).post('/api/v1/contacto').set('Content-Type','application/json').send('{x')).status).toBe(400);
  });
  it('cobertura acepta capitalización y espacios; rechaza comunas ajenas',()=>{
    expect(comunaConCobertura(' LA SERENA ')).toBe(true);
    expect(comunaConCobertura('Coquimbo')).toBe(true);
    expect(comunaConCobertura('Santiago')).toBe(false);
    expect(comunaConCobertura(null)).toBe(false);
  });
});
describe('Común · historial de vistos',()=>{
  it('requiere sesión, registra sin duplicados y no comparte historial',async()=>{
    const base='/api/v1/vistos';
    expect((await request(app).get(base)).status).toBe(401);
    expect((await request(app).post(base+'/P1').set(auth(cliente))).status).toBe(200);
    expect((await request(app).post(base+'/P1').set(auth(cliente))).body).toHaveLength(1);
    expect((await request(app).get(base).set(auth(cliente))).body[0].codigo).toBe('P1');
    expect((await request(app).get(base).set(auth(otro))).body).toEqual([]);
    expect((await request(app).post(base+'/NO').set(auth(cliente))).status).toBe(404);
  });
});
