import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError, parse } from '../lib/http.js';
import { sendResetCode } from '../lib/mailer.js';
import {
  forgotSchema, loginSchema, passwordSchema, profileSchema, resetSchema, verifySchema,
} from '../lib/schemas.js';
import { endSession, requireAuth, startSession } from '../middleware/auth.js';
import { User } from '../models/index.js';

const CODE_MINUTES = 15;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const DUMMY_HASH = bcrypt.hashSync(crypto.randomUUID(), 12);

export const hashPassword = (password) => bcrypt.hash(password, 12);
const hashCode = (userId, code) =>
  crypto.createHmac('sha256', config.jwtSecret).update(`${userId}:${code}`).digest('hex');
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60_000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: message }),
  });

export function authRouter() {
  const router = Router();
  const loginLimit = limiter(20, 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
  const resetLimit = limiter(30, 'Demasiadas solicitudes. Espera 15 minutos y vuelve a probar.');

  router.post('/login', loginLimit, async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await User.findOne({ email }).select('+passwordHash');
    // Se compara siempre, para que el tiempo de respuesta no revele si el correo existe.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'Correo o contraseña incorrectos.');
    startSession(res, user);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.post('/forgot', resetLimit, async (req, res) => {
    const { email } = parse(forgotSchema, req.body);
    const user = await User.findOne({ email }).select('+reset');
    const recentlySent = user?.reset?.sentAt && Date.now() - user.reset.sentAt.getTime() < RESEND_SECONDS * 1000;
    if (user && !recentlySent) {
      const code = String(crypto.randomInt(1_000_000)).padStart(6, '0');
      user.reset = {
        hash: hashCode(user.id, code), attempts: 0,
        sentAt: new Date(), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
      };
      await user.save();
      sendResetCode({ name: user.name, email: user.email, code, minutes: CODE_MINUTES }).catch(async (err) => {
        console.error('No se pudo enviar el código de recuperación:', err.message);
        await User.updateOne({ _id: user._id }, { $unset: { reset: 1 } }).catch(() => {});
      });
    }
    res.json({ message: 'Si el correo está registrado, recibirás un código en unos minutos.', resendIn: RESEND_SECONDS });
  });

  router.post('/verify-code', resetLimit, async (req, res) => {
    const { email, code } = parse(verifySchema, req.body);
    // El intento se cuenta en la misma operación que lo autoriza, así no se puede superar el límite en paralelo.
    const user = await User.findOneAndUpdate(
      { email, 'reset.expiresAt': { $gt: new Date() }, 'reset.attempts': { $lt: MAX_ATTEMPTS } },
      { $inc: { 'reset.attempts': 1 } },
      { returnDocument: 'after' },
    ).select('+reset');
    const expected = Buffer.from(user?.reset?.hash ?? '');
    const actual = Buffer.from(user ? hashCode(user.id, code) : '');
    if (!user || expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      throw new HttpError(400, 'El código no es correcto o ya venció.');
    }
    const token = jwt.sign({ h: user.reset.hash }, config.jwtSecret, {
      subject: user.id, audience: 'reset', expiresIn: '10m', algorithm: 'HS256',
    });
    res.json({ token });
  });

  router.post('/reset', resetLimit, async (req, res) => {
    const { token, password } = parse(resetSchema, req.body);
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { audience: 'reset', algorithms: ['HS256'] });
    } catch {
      throw new HttpError(400, 'La validación venció. Pide un código nuevo.');
    }
    const passwordHash = await hashPassword(password);
    // El filtro por hash hace que cada código sirva una sola vez.
    const user = await User.findOneAndUpdate(
      { _id: payload.sub, 'reset.hash': payload.h },
      { $set: { passwordHash }, $inc: { sessionVersion: 1 }, $unset: { reset: 1 } },
    );
    if (!user) throw new HttpError(400, 'Este código ya se usó. Pide uno nuevo.');
    endSession(res);
    res.json({ message: 'Contraseña actualizada.' });
  });

  router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

  const checkPassword = async (id, password) => {
    const user = await User.findById(id).select('+passwordHash');
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
      const message = 'La contraseña actual no es correcta.';
      throw new HttpError(400, message, { currentPassword: message });
    }
    return user;
  };

  router.put('/profile', requireAuth, loginLimit, async (req, res) => {
    const { name, email, currentPassword } = parse(profileSchema, req.body);
    const user = req.user;
    if (email !== user.email) await checkPassword(user._id, currentPassword);
    user.set({ name, email });
    await user.save();
    res.json({ user: publicUser(user) });
  });

  router.put('/password', requireAuth, loginLimit, async (req, res) => {
    const { currentPassword, password } = parse(passwordSchema, req.body);
    const user = await checkPassword(req.user._id, currentPassword);
    user.passwordHash = await hashPassword(password);
    user.sessionVersion += 1;
    await user.save();
    startSession(res, user);
    res.json({ message: 'Contraseña actualizada.' });
  });

  return router;
}
