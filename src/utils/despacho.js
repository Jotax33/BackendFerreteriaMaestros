export const COMUNAS_DESPACHO = ['La Serena', 'Coquimbo'];
const norm = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const comunaConCobertura = (c) => COMUNAS_DESPACHO.some((x) => norm(x) === norm(c));