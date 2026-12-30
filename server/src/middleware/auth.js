import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';
import { User } from '../models/index.js';

const COOKIE = 'ti_session';
const DAYS = 7;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: config.production, path: '/' });

export function startSession(res, user) {
  const token = jwt.sign({ v: user.sessionVersion }, config.jwtSecret, {
    subject: String(user._id), audience: 'session', expiresIn: `${DAYS}d`, algorithm: 'HS256',
  });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: DAYS * 86_400_000 });
}

export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions());

export async function requireAuth(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies?.[COOKIE], config.jwtSecret, { audience: 'session', algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Inicia sesión para continuar.');
  }
  const user = await User.findById(payload.sub);
  if (!user || user.sessionVersion !== payload.v) throw new HttpError(401, 'Tu sesión terminó. Inicia sesión de nuevo.');
  req.user = user;
  next();
}
