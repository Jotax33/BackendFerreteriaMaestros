import 'dotenv/config';
import app from './app.js';

const requeridas = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET'];
const faltan = requeridas.filter((k) => !process.env[k]);
if (faltan.length) {
  console.error(`Faltan variables en .env: ${faltan.join(', ')}`);
  process.exit(1);
}

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, '0.0.0.0', () => console.log(`API en puerto ${PORT}`));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`El puerto ${PORT} ya está en uso (¿otra instancia o pm2 corriendo?).`);
  } else {
    console.error(e);
  }
  process.exit(1);
});
