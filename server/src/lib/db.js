import mongoose from 'mongoose';
import { config } from '../config.js';
import { hashPassword } from '../routes/auth.js';
import { User } from '../models/index.js';
import { parse } from './http.js';
import { adminSchema } from './schemas.js';

export async function connect(uri = config.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
  // Crea los índices únicos antes de aceptar peticiones.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

/** El sistema no tiene registro: el primer administrador sale de las variables de entorno. */
export async function ensureAdmin() {
  if (await User.exists({})) return;
  const { name, email, password } = config.admin;
  if (!email || !password) {
    console.warn('No hay usuarios. Define ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD y reinicia el servidor.');
    return;
  }
  const data = parse(adminSchema, { name: name || 'Administrador', email, password });
  await User.create({ name: data.name, email: data.email, passwordHash: await hashPassword(data.password) });
  console.log(`Administrador creado: ${data.email}`);
}
