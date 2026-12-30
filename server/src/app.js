import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { config } from './config.js';
import { HttpError } from './lib/http.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { insightsRouter } from './routes/insights.js';
import { clientsRouter, expensesRouter, imagesRouter, itemsRouter, landsRouter, machinesRouter } from './routes/records.js';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.production) app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'blob:'],
        workerSrc: ["'self'", 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        upgradeInsecureRequests: config.production ? [] : null,
      },
    },
  }));
  app.use(compression());
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use('/auth', authRouter());
  api.use(requireAuth);
  api.use('/maquinarias', machinesRouter());
  api.use('/clientes', clientsRouter());
  api.use('/gastos', expensesRouter());
  api.use('/terrenos', landsRouter());
  api.use('/articulos', itemsRouter());
  api.use('/imagenes', imagesRouter());
  api.use(insightsRouter());
  api.use(() => { throw new HttpError(404, 'Ruta no encontrada.'); });
  app.use('/api', api);

  if (fs.existsSync(DIST)) {
    app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(DIST));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    let { status, message, fields } = err;
    if (err.code === 11000) {
      status = 409;
      const key = Object.keys(err.keyPattern ?? {})[0];
      message = {
        serialNumber: 'Ya existe una maquinaria con ese número de serie.',
        machines: 'Una de las maquinarias ya está vendida a otro cliente.',
        email: 'Ese correo ya está en uso.',
      }[key] ?? 'Ese registro ya existe.';
      fields = { [key]: message };
    } else if (err.name === 'CastError') {
      [status, message] = [404, 'Registro no encontrado.'];
    } else if (err.code === 'LIMIT_FILE_SIZE') {
      [status, message] = [413, 'La imagen pesa más de 10 MB.'];
    } else if (err.name === 'MulterError') {
      [status, message] = [400, 'No se pudo recibir la imagen.'];
    } else if (!(err instanceof HttpError)) {
      status = status >= 400 && status < 500 ? status : 500;
      if (status === 500) console.error(err);
      message = status === 500 ? 'Ocurrió un error en el servidor. Inténtalo de nuevo.' : 'La solicitud no es válida.';
    }
    res.status(status).json({ error: message, fields });
  });
  return app;
}
