'use strict';

const jwt = require('jsonwebtoken');

const signToken = (user) =>
  jwt.sign(
    { username: user.username, email: user.email },
    process.env.JWT_SECRET,
    {
      subject:   user.id,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );

module.exports = { signToken };
