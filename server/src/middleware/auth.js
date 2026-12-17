import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { ApiError } from '../utils/errors.js';

// Shared by sign and verify so the two can never drift apart (algorithm/issuer mismatch
// makes every freshly issued token fail verification).
const ALGORITHM = 'HS256';
const ISSUER = 'resolvehub';
const EXPIRES_IN = '8h';

function assertSecret(secret) {
  if (typeof secret !== 'string' || secret.length < 32)
    throw new Error('JWT secret is missing or too short; check JWT_SECRET in server/.env.');
}

export function signToken(user, secret) {
  assertSecret(secret);
  return jwt.sign({}, secret, {
    subject: String(user._id),
    expiresIn: EXPIRES_IN,
    algorithm: ALGORITHM,
    issuer: ISSUER,
  });
}

export function verifyToken(token, secret) {
  return jwt.verify(token, secret, { algorithms: [ALGORITHM], issuer: ISSUER });
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') throw new ApiError(403, 'Administrator access required.');
  next();
}

export function authenticate(secret) {
  assertSecret(secret);
  return async (req, _res, next) => {
    const token = req.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) throw new ApiError(401, 'Sign in to continue.');
    let payload;
    try {
      payload = verifyToken(token, secret);
    } catch (error) {
      if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test')
        console.warn(`JWT rejected (${error.name}): ${error.message}`);
      if (error.name === 'TokenExpiredError')
        throw new ApiError(401, 'Session expired. Sign in again.');
      throw new ApiError(401, 'Session is invalid. Sign in again.');
    }
    if (typeof payload !== 'object' || !/^[a-f0-9]{24}$/i.test(payload.sub || ''))
      throw new ApiError(401, 'Invalid session.');
    // lean(): plain object, no Mongoose document overhead on every authenticated request.
    req.user = await User.findById(payload.sub).select('name email role').lean();
    if (!req.user) throw new ApiError(401, 'Account no longer exists.');
    next();
  };
}
