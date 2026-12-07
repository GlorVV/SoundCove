const jwt = require('jsonwebtoken');
const config = require('../config');
const { unauthorized, forbidden } = require('../utils/errors');
const { query } = require('../db/pool');

const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '7d' });

function readToken(req) {
  const h = req.headers.authorization || '';
  const m = /^Bearer (.+)$/.exec(h);
  if (!m) return null;
  try {
    const p = jwt.verify(m[1], config.jwtSecret);
    return { id: Number(p.sub), role: p.role };
  } catch {
    return undefined; 
  }
}

async function requireAuth(req, _res, next) {
  const u = readToken(req);
  if (u === null) return next(unauthorized());
  if (u === undefined) return next(unauthorized('Invalid or expired token'));
  try {
    const { rows } = await query('SELECT id, role FROM users WHERE id = $1', [u.id]);
    if (!rows[0]) return next(unauthorized('Account no longer exists'));
    req.user = { id: rows[0].id, role: rows[0].role };
    next();
  } catch (err) {
    next(err);
  }
}

function optionalAuth(req, _res, next) {
  const u = readToken(req);
  if (u) req.user = u;
  next();
}

const canModify = (user, ownerId) => user.role === 'admin' || user.id === ownerId;
const assertCanModify = (user, ownerId) => {
  if (!canModify(user, ownerId)) throw forbidden('Only the owner or an admin can change this');
};

module.exports = { signToken, requireAuth, optionalAuth, assertCanModify };
