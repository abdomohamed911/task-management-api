// Accounts and sessions without an outside service: scrypt for the password and a
// signed token for the session. The signing key comes from AUTH_SECRET when it is
// set, otherwise it is generated once and kept in data/auth.secret, which means a
// redeploy signs everyone out and nothing worse.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const SECRET_PATH = path.join(DATA_DIR, 'auth.secret');
const TOKEN_DAYS = 30;
const KEY_LENGTH = 64;

let secret = null;

function signingKey() {
  if (secret) return secret;
  if (process.env.AUTH_SECRET) {
    secret = process.env.AUTH_SECRET;
    return secret;
  }
  try {
    secret = fs.readFileSync(SECRET_PATH, 'utf8').trim();
  } catch (error) {
    secret = crypto.randomBytes(32).toString('hex');
  }
  if (!secret) secret = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  } catch (error) {
    // A read only disk is fine: the key still works for this process.
  }
  return secret;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return { salt, hash };
}

function checkPassword(password, salt, expected) {
  if (typeof password !== 'string' || !salt || !expected) return false;
  const candidate = crypto.scryptSync(password, salt, KEY_LENGTH);
  const known = Buffer.from(expected, 'hex');
  return candidate.length === known.length && crypto.timingSafeEqual(candidate, known);
}

function base64url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sign(payload) {
  return crypto
    .createHmac('sha256', signingKey())
    .update(payload)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function issueToken(userId) {
  const body = base64url(JSON.stringify({ uid: userId, exp: Date.now() + TOKEN_DAYS * 24 * 60 * 60 * 1000 }));
  return `${body}.${sign(body)}`;
}

function readToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, signature] = token.split('.');
  const given = Buffer.from(signature);
  const known = Buffer.from(sign(body));
  if (given.length !== known.length || !crypto.timingSafeEqual(given, known)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    if (!payload || !payload.uid || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (error) {
    return null;
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 160) : '';
}

function validateCredentials(email, password) {
  if (!EMAIL.test(cleanEmail(email))) return 'Enter a valid email address.';
  if (typeof password !== 'string' || password.length < 8) return 'A password needs at least 8 characters.';
  if (password.length > 200) return 'That password is too long.';
  return null;
}

module.exports = {
  hashPassword,
  checkPassword,
  issueToken,
  readToken,
  cleanEmail,
  validateCredentials,
};
