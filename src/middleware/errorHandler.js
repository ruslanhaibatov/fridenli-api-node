'use strict';

const errorHandler = (err, req, res, next) => {
  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Conflict',
      message: 'A record with that value already exists.',
    });
  }

  if (err.code === '23514') {
    return res.status(422).json({
      error: 'Unprocessable Entity',
      message: 'A database constraint was violated.',
    });
  }

  const status  = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  if (status >= 500) console.error('unhandled error:', err);

  return res.status(status).json({ error: err.name || 'Error', message });
};

module.exports = { errorHandler };
