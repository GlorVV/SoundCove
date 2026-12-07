const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query } = require('../db/pool');
const { validate, z } = require('../middleware/validate');
const { signToken, requireAuth } = require('../middleware/auth');
const { created, ok } = require('../utils/respond');
const { AppError, conflict, forbidden, notFound } = require('../utils/errors');
const config = require('../config');

const publicUser = (u) => ({ id: u.id, username: u.username, email: u.email, role: u.role, created_at: u.created_at });

const registerBody = z.object({
  username: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_.-]+$/, 'letters, digits, _ . - only'),
  email: z.email().max(200),
  password: z.string().min(8).max(72),
  role: z.enum(['listener', 'composer']).default('listener'), 
});

const registrationOpen = (_req, _res, next) => (config.allowRegistration ? next() : next(forbidden('Registration is closed')));

router.post('/register', registrationOpen, validate({ body: registerBody }), async (req, res) => {
  const { username, email, password, role } = req.valid.body;
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await query(
      `INSERT INTO users (username, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING *`,
      [username, email, hash, role]
    );
    created(res, { user: publicUser(rows[0]), token: signToken(rows[0]) });
  } catch (err) {
    if (err.code === '23505') throw conflict('Username or email is already taken');
    throw err;
  }
});

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const loginBody = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

router.post('/login', validate({ body: loginBody }), async (req, res) => {
  const { email, password } = req.valid.body;
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const okPw = await bcrypt.compare(password, rows[0]?.password_hash ?? DUMMY_HASH) && Boolean(rows[0]);
  if (!okPw) throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password'); // same message for both cases
  ok(res, { user: publicUser(rows[0]), token: signToken(rows[0]) });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw notFound('User');
  ok(res, publicUser(rows[0]));
});

module.exports = router;
