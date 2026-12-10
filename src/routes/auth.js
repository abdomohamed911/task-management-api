// Accounts: sign up, log in, and a guest account so a visitor can try the
// workspace without typing an email. Sessions are signed tokens the client keeps
// and sends back as a bearer token.
const express = require('express');
const auth = require('../workspace/auth');
const store = require('../workspace/store');

const router = express.Router();

function session(user) {
  return { token: auth.issueToken(user.id), user: store.publicUser(user) };
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = auth.readToken(token);
  const user = payload ? store.findUserById(payload.uid) : null;
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Your session expired. Please log in again.' });
  }
  req.user = user;
  next();
}

router.post('/signup', (req, res) => {
  const email = auth.cleanEmail(req.body && req.body.email);
  const password = req.body && req.body.password;
  const problem = auth.validateCredentials(email, password);
  if (problem) return res.status(422).json({ error: 'Invalid input', message: problem });
  if (store.findUserByEmail(email)) {
    return res.status(409).json({ error: 'Email taken', message: 'An account with that email already exists.' });
  }
  const { salt, hash } = auth.hashPassword(password);
  const user = store.createUser({ email, salt, hash });
  res.status(201).json(session(user));
});

router.post('/login', (req, res) => {
  const email = auth.cleanEmail(req.body && req.body.email);
  const password = req.body && req.body.password;
  const user = store.findUserByEmail(email);
  if (!user || !auth.checkPassword(password, user.salt, user.hash)) {
    return res.status(401).json({ error: 'Unauthorized', message: 'That email and password do not match an account.' });
  }
  res.json(session(user));
});

router.post('/guest', (req, res) => {
  const user = store.createUser({ guest: true });
  res.status(201).json(session(user));
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: store.publicUser(req.user) });
});

module.exports = { router, requireAuth };
