const env = process.env;

export const config = {
  production: env.NODE_ENV === 'production',
  port: Number(env.PORT) || 4000,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET,
  admin: { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
  brevo: {
    apiKey: env.BREVO_API_KEY,
    senderEmail: env.BREVO_SENDER_EMAIL,
    senderName: env.BREVO_SENDER_NAME || 'Tractor Import',
  },
};

export function assertConfig() {
  if (!config.mongoUri) throw new Error('Falta MONGODB_URI en las variables de entorno.');
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');
  }
}
