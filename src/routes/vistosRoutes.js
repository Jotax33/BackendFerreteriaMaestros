import express from 'express';
import * as repo from '../repositories/vistosRepository.js';
import { verificarToken } from '../midlewares/auth.js';

const router = express.Router();

router.use(verificarToken);

/**
 * @swagger
 * /api/v1/vistos:
 *   get:
 *     summary: Productos vistos por el usuario autenticado (últimos 20, más reciente primero)
 *     tags: [Vistos]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "Lista [{codigo, visto_en}]" }
 *       401: { description: No autenticado }
 */
router.get('/', async (req, res) => {
  res.status(200).json(await repo.listar(req.user.id));
});

/**
 * @swagger
 * /api/v1/vistos/{codigo}:
 *   post:
 *     summary: Registrar que el usuario vio un producto
 *     tags: [Vistos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: codigo, required: true, schema: { type: string }, example: HM-001 }
 *     responses:
 *       200: { description: Lista de vistos actualizada }
 *       404: { description: Producto no encontrado }
 */
router.post('/:codigo', async (req, res) => {
  if (!(await repo.registrar(req.user.id, req.params.codigo))) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }
  res.status(200).json(await repo.listar(req.user.id));
});

export default router;