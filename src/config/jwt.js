import jwt from 'jsonwebtoken';

export const EXPIRA_SEGUNDOS = 4 * 60 * 60; // 4 horas

function secreto() {
  if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET en las variables de entorno');
  return process.env.JWT_SECRET;
}

function opcionesComunes() {
  const o = {};
  if (process.env.JWT_ISSUER) o.issuer = process.env.JWT_ISSUER;
  if (process.env.JWT_AUDIENCE) o.audience = process.env.JWT_AUDIENCE;
  return o;
}


export function firmarToken(usuario) {
  return jwt.sign({ email: usuario.email, rol: usuario.rol }, secreto(), {
    algorithm: 'HS256',
    subject: String(usuario.id),
    expiresIn: EXPIRA_SEGUNDOS,
    ...opcionesComunes(),
  });
}

export function verificarJwt(token) {
  return jwt.verify(token, secreto(), { algorithms: ['HS256'], ...opcionesComunes() });
}
