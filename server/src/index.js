import mongoose from 'mongoose';
import { createApp } from './app.js';
import { assertConfig, config } from './config.js';
import { connect, ensureAdmin } from './lib/db.js';

try {
  assertConfig();
  await connect();
  await ensureAdmin();
} catch (err) {
  console.error('No se pudo iniciar:', err.message);
  process.exit(1);
}

const server = createApp().listen(config.port);
server.on('listening', () => console.log(`Tractor Import escuchando en el puerto ${config.port}`));
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE'
    ? `El puerto ${config.port} ya está en uso. Cierra la otra ventana del servidor o cambia PORT en .env.`
    : err.message);
  process.exit(1);
});

process.on('SIGTERM', () => server.close(() => mongoose.disconnect().then(() => process.exit(0))));
