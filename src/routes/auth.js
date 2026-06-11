'use strict';

const express  = require('express');
const bcrypt   = require('bcryptjs');
const db       = require('../db/pool');
const { signToken }                                = require('../utils/jwt');
const { authenticate }                             = require('../middleware/auth');
const { assert400, isValidEmail, isValidPassword } = require('../utils/validators');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    assert400(!username || typeof username !== 'string', 'username is required.');
    assert400(username.trim().length < 3, 'username must be at least 3 characters.');
    assert400(!isValidEmail(email), 'a valid email address is required.');
    assert400(
      !isValidPassword(password),
      'password must be at least 8 characters and include uppercase, lowercase and a digit.'
    );

    const exists = await db.query(
      'SELECT id FROM users WHERE username = $1 OR email = $2 LIMIT 1',
      [username.trim().toLowerCase(), email.toLowerCase()]
    );

    if (exists.rows.length > 0) {
      return res.status(409).json({
        error:   'Conflict',
        message: 'username or email already taken.',
      });
    }

    const rounds       = parseInt(process.env.BCRYPT_ROUNDS || '10');
    const passwordHash = await bcrypt.hash(password, rounds);

    const { rows } = await db.query(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, created_at`,
      [username.trim().toLowerCase(), email.toLowerCase(), passwordHash]
    );

    const user  = rows[0];
    const token = signToken(user);

    return res.status(201).json({
      token,
      user: {
        id:         user.id,
        username:   user.username,
        email:      user.email,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    assert400(!isValidEmail(email), 'a valid email address is required.');
    assert400(!password, 'password is required.');

    const { rows } = await db.query(
      'SELECT id, username, email, password_hash FROM users WHERE email = $1 LIMIT 1',
      [email.toLowerCase()]
    );

    const invalid = 'invalid email or password.';

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Unauthorized', message: invalid });
    }

    const user  = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);

    if (!match) {
      return res.status(401).json({ error: 'Unauthorized', message: invalid });
    }

    const token = signToken(user);

    return res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'user not found.' });
    }

    return res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
