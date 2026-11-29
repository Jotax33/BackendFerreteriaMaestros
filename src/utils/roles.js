export const ROL = { ADMIN: 1, VENDEDOR: 2, CONTRATISTA: 3, CLIENTE: 4 };
export const ROLES_VALIDOS = Object.values(ROL);
export const MENSAJE_ROLES =
  'El rol_id debe ser 1 (Administrador), 2 (Vendedor), 3 (Contratista) o 4 (Cliente registrado).';

export const DOMINIO_ADMIN = '@maestros.cl';

export const esCorreoMaestros = (email) => String(email).toLowerCase().endsWith(DOMINIO_ADMIN);

export function errorCorreoParaRol(email, rolId) {
  if (Number(rolId) === ROL.ADMIN && !esCorreoMaestros(email)) {
    return `Los administradores deben usar un correo ${DOMINIO_ADMIN}`;
  }
  return null;
}
