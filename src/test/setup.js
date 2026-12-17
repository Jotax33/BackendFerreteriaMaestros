import { vi, beforeAll, afterAll } from 'vitest';

vi.mock('../config/db.js', async () => ({ default: (await import('./helpers/dbTest.js')).default }));
vi.stubEnv('JWT_SECRET', 'secreto-exclusivo-de-pruebas-no-usar-en-produccion');
vi.stubEnv('JWT_ISSUER', '');
vi.stubEnv('JWT_AUDIENCE', '');
vi.stubEnv('NODE_ENV', 'test');

beforeAll(async () => {
  await (await import('./helpers/dbTest.js')).iniciarBase();
}, 30000);
afterAll(async () => {
  await (await import('./helpers/dbTest.js')).default.end();
});