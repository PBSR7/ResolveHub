import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export function getConfig() {
  const { MONGODB_URI, CLIENT_ORIGIN, PORT, NODE_ENV, TRUST_PROXY } = process.env;
  // Trim so stray whitespace/CR from copy-pasting can't make the signing key differ.
  const JWT_SECRET = process.env.JWT_SECRET?.trim();
  if (!MONGODB_URI)
    throw new Error('MONGODB_URI is required. Copy server/.env.example to server/.env.');
  if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('replace-with-')) {
    throw new Error(
      'JWT_SECRET must be a unique secret of at least 32 characters. Generate one with: ' +
        `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
    );
  }
  const port = Number(PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  return {
    mongoUri: MONGODB_URI,
    jwtSecret: JWT_SECRET,
    port,
    origin: CLIENT_ORIGIN || 'http://localhost:5173',
    production: NODE_ENV === 'production',
    // Number of reverse-proxy hops (Render = 1). Defaults to 1 in production, off locally.
    trustProxy:
      TRUST_PROXY !== undefined
        ? Number(TRUST_PROXY) || false
        : NODE_ENV === 'production'
          ? 1
          : false,
  };
}
