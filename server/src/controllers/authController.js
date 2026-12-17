import bcrypt from 'bcryptjs';
import { User, publicUser } from '../models/User.js';
import { registration, login } from '../utils/validation.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/errors.js';

export function authControllers(secret) {
  return {
    register: async (req, res) => {
      const { name, email, password } = registration.parse(req.body);
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({ name, email, passwordHash });
      res.status(201).json({ user: publicUser(user), token: signToken(user, secret) });
    },
    login: async (req, res) => {
      const { email, password } = login.parse(req.body);
      const user = await User.findOne({ email }).select('+passwordHash');
      // Compare against a fixed valid hash even when account does not exist.
      const valid = await bcrypt.compare(
        password,
        user?.passwordHash ?? '$2b$12$C6UzMDM.H6dfI/f/IKcEe.9JQHj4kDsxRMZ7kjEUO5XBG8MxB.D2e',
      );
      if (!user || !valid) throw new ApiError(401, 'Incorrect email or password.');
      res.json({ user: publicUser(user), token: signToken(user, secret) });
    },
    me: (req, res) => res.json({ user: publicUser(req.user) }),
  };
}
