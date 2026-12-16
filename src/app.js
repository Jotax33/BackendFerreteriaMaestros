import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pool from './config/db.js';
import { manejarErrores } from './midlewares/errores.js';
import authRoutes from './routes/authRoutes.js';
import usuariosRoutes from './routes/usuariosRoutes.js';
import productosRoutes from './routes/productosRoutes.js';
import setupSwagger from './docs/swagger.js';
import carritoRoutes from './routes/carritoRoutes.js';
import comprasRoutes from './routes/comprasRoutes.js';
import vistosRoutes from './routes/vistosRoutes.js';
import reportesRoutes from './routes/reportesRoutes.js';
import contactoRoutes from './routes/contactoRoutes.js';
import cuentaCorrienteRoutes from './routes/cuentaCorrienteRoutes.js';
import categoriasRoutes from './routes/categoriasRoutes.js';

const app = express();

// FRONTEND_URL puede tener varios orígenes separados por coma.
// Ej.: FRONTEND_URL=http://98.89.249.208,http://localhost:5173
// Si no se define, se acepta cualquier origen (útil solo en desarrollo).
const origenes = (process.env.FRONTEND_URL || '')
  .split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: origenes.length ? origenes : true }));
app.use(express.json());

app.get('/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ estado: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/usuarios', usuariosRoutes);
app.use('/api/v1/productos', productosRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/v1/carrito', carritoRoutes);
app.use('/api/carrito', carritoRoutes);
app.use('/api/v1/compras', comprasRoutes);
app.use('/api/compras', comprasRoutes);
app.use('/api/v1/vistos', vistosRoutes);
app.use('/api/vistos', vistosRoutes);
app.use('/api/v1/reportes', reportesRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/v1/contacto', contactoRoutes);
app.use('/api/contacto', contactoRoutes);
app.use('/api/v1/cuenta-corriente', cuentaCorrienteRoutes);
app.use('/api/cuenta-corriente', cuentaCorrienteRoutes);
app.use('/api/v1/categorias', categoriasRoutes);
app.use('/api/categorias', categoriasRoutes);

setupSwagger(app);

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
app.use(manejarErrores);

export default app;