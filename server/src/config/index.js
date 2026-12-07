require('dotenv').config();

const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-not-for-production',
  allowRegistration: process.env.ALLOW_REGISTRATION === 'true',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  audius: {
    baseUrl: process.env.AUDIUS_BASE_URL || 'https://api.audius.co/v1',
    appName: process.env.AUDIUS_APP_NAME || 'sound-cove',
    timeoutMs: Number(process.env.API_TIMEOUT_MS) || 6000,
    cacheTtlMs: Number(process.env.API_CACHE_TTL_MS) || 300000,
  },
};

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production');
}
if (!config.databaseUrl) throw new Error('DATABASE_URL is not set (see .env.example)');
module.exports = config;
