// Crea un administrador o, si el correo ya existe, le cambia la clave.
// Uso: npm run create-admin -- "Nombre" correo@ejemplo.com "clave-segura"
import mongoose from 'mongoose';
import { assertConfig } from '../config.js';
import { connect } from '../lib/db.js';
import { parse } from '../lib/http.js';
import { adminSchema } from '../lib/schemas.js';
import { User } from '../models/index.js';
import { hashPassword } from '../routes/auth.js';

try {
  assertConfig();
  const [name, email, password] = process.argv.slice(2);
  const data = parse(adminSchema, { name, email, password });
  await connect();
  await User.updateOne(
    { email: data.email },
    { $set: { name: data.name, passwordHash: await hashPassword(data.password) }, $inc: { sessionVersion: 1 }, $unset: { reset: 1 } },
    { upsert: true },
  );
  console.log(`Listo: ${data.email} ya puede iniciar sesión.`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
