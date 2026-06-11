'use strict';

const express = require('express');
const db      = require('../db/pool');
const { authenticate }                 = require('../middleware/auth');
const { assert400, isPositiveNumber }  = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.post('/', async (req, res, next) => {
  try {
    let { currency = 'EUR' } = req.body;
    currency = String(currency).toUpperCase().trim();

    assert400(currency.length !== 3, 'currency must be a 3-letter ISO code (e.g. EUR, USD).');

    const { rows } = await db.query(
      `INSERT INTO wallets (user_id, currency)
       VALUES ($1, $2)
       RETURNING id, user_id, currency, balance, created_at`,
      [req.user.id, currency]
    );

    return res.status(201).json({ wallet: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, currency, balance, created_at
       FROM wallets
       WHERE user_id = $1
       ORDER BY created_at ASC`,
      [req.user.id]
    );

    return res.json({ wallets: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, currency, balance, created_at
       FROM wallets
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'wallet not found.' });
    }

    return res.json({ wallet: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/deposit', async (req, res, next) => {
  try {
    const { amount, note } = req.body;

    assert400(!isPositiveNumber(Number(amount)), 'amount must be a positive number.');

    const depositAmount = Number(Number(amount).toFixed(2));

    const wallet = await db.withTransaction(async (client) => {
      const { rows: owned } = await client.query(
        'SELECT id, currency, balance FROM wallets WHERE id = $1 AND user_id = $2 FOR UPDATE',
        [req.params.id, req.user.id]
      );

      if (owned.length === 0) {
        const err = new Error('wallet not found.'); err.status = 404; throw err;
      }

      const { rows: updated } = await client.query(
        `UPDATE wallets SET balance = balance + $1
         WHERE id = $2
         RETURNING id, currency, balance`,
        [depositAmount, req.params.id]
      );

      await client.query(
        `INSERT INTO transactions (receiver_wallet_id, amount, currency, type, note)
         VALUES ($1, $2, $3, 'deposit', $4)`,
        [req.params.id, depositAmount, owned[0].currency, note || null]
      );

      return updated[0];
    });

    return res.json({ wallet });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
