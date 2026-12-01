import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} muhit o'zgaruvchisi berilmagan (.env ni tekshiring)`);
  return value;
}

export function loadConfig() {
  const jwtSecret = required('JWT_SECRET');
  if (jwtSecret.length < 32) throw new Error("JWT_SECRET kamida 32 belgi bo'lishi kerak");
  return {
    databaseUrl: required('DATABASE_URL'),
    jwtSecret,
    credentialsKey: required('CREDENTIALS_KEY'),
    port: Number(process.env.PORT ?? 3100),
    // Production'da 127.0.0.1: API faqat Nginx orqali ochiladi. Bo'sh bo'lsa hamma interfeys (dev, telefondan sinash)
    host: process.env.HOST || undefined,
    trustProxy: process.env.TRUST_PROXY === '1',
    corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
  };
}
