'use strict';

const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  const header = req.headers['authorization'];

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or malformed Authorization header.',
    });
  }

  const token = header.slice(7);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id:       payload.sub,
      username: payload.username,
      email:    payload.email,
    };
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Token expired. Please log in again.'
        : 'Invalid token.';
    return res.status(401).json({ error: 'Unauthorized', message });
  }
};

module.exports = { authenticate };
