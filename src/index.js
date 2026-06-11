'use strict';

require('dotenv').config();

const express = require('express');

const authRoutes     = require('./routes/auth');
const walletRoutes   = require('./routes/wallets');
const transferRoutes = require('./routes/transfers');
const { errorHandler } = require('./middleware/errorHandler');

const app  = express();
const PORT = parseInt(process.env.PORT || '3000');

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const s  = res.statusCode;
    const c  = s >= 500 ? '\x1b[31m' : s >= 400 ? '\x1b[33m' : '\x1b[32m';
    console.log(`${c}${req.method} ${req.originalUrl} ${s}\x1b[0m ${ms}ms`);
  });
  next();
});

app.get('/', (req, res) => {
  res.json({
    name:    'financial-api-node',
    version: '1.0.0',
    routes: ['/api/auth', '/api/wallets', '/api/transfers'],
  });
});

app.use('/api/auth',      authRoutes);
app.use('/api/wallets',   walletRoutes);
app.use('/api/transfers', transferRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', message: `${req.method} ${req.path} not found.` });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`running on http://localhost:${PORT}`);
});

module.exports = app;
