'use strict';

const express = require('express');
const db      = require('../db/pool');
const { authenticate }                = require('../middleware/auth');
const { assert400, isPositiveNumber } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.post('/', async (req, res, next) => {
  try {
    const { from_wallet_id, to_wallet_id, amount, note } = req.body;

    assert400(!from_wallet_id, 'from_wallet_id is required.');
    assert400(!to_wallet_id,   'to_wallet_id is required.');
    assert400(from_wallet_id === to_wallet_id, 'cannot transfer to the same wallet.');
    assert400(!isPositiveNumber(Number(amount)), 'amount must be a positive number.');

    const transferAmount = Number(Number(amount).toFixed(2));

    const result = await db.withTransaction(async (client) => {
      const { rows: senderRows } = await client.query(
        `SELECT id, user_id, currency, balance
         FROM wallets
         WHERE id = $1 AND user_id = $2
         FOR UPDATE`,
        [from_wallet_id, req.user.id]
      );

      if (senderRows.length === 0) {
        const err = new Error('sender wallet not found or does not belong to you.');
        err.status = 404; throw err;
      }

      const { rows: receiverRows } = await client.query(
        `SELECT id, user_id, currency, balance
         FROM wallets
         WHERE id = $1
         FOR UPDATE`,
        [to_wallet_id]
      );

      if (receiverRows.length === 0) {
        const err = new Error('receiver wallet not found.');
        err.status = 404; throw err;
      }

      const sender   = senderRows[0];
      const receiver = receiverRows[0];

      if (sender.currency !== receiver.currency) {
        const err = new Error(
          `currency mismatch: sender has ${sender.currency}, receiver has ${receiver.currency}.`
        );
        err.status = 422; throw err;
      }

      if (parseFloat(sender.balance) < transferAmount) {
        const err = new Error(
          `insufficient funds. available: ${sender.balance} ${sender.currency}.`
        );
        err.status = 422; throw err;
      }

      const { rows: updatedSender } = await client.query(
        `UPDATE wallets SET balance = balance - $1
         WHERE id = $2
         RETURNING id, currency, balance`,
        [transferAmount, sender.id]
      );

      const { rows: updatedReceiver } = await client.query(
        `UPDATE wallets SET balance = balance + $1
         WHERE id = $2
         RETURNING id, currency, balance`,
        [transferAmount, receiver.id]
      );

      const { rows: txRows } = await client.query(
        `INSERT INTO transactions
           (sender_wallet_id, receiver_wallet_id, amount, currency, type, status, note)
         VALUES ($1, $2, $3, $4, 'transfer', 'completed', $5)
         RETURNING id, amount, currency, type, status, note, created_at`,
        [sender.id, receiver.id, transferAmount, sender.currency, note || null]
      );

      return {
        transaction:     txRows[0],
        sender_wallet:   updatedSender[0],
        receiver_wallet: updatedReceiver[0],
      };
    });

    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1'));
    const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit || '20')));
    const offset = (page - 1) * limit;

    const { rows } = await db.query(
      `SELECT
         t.id,
         t.type,
         t.status,
         t.amount,
         t.currency,
         t.note,
         t.created_at,
         sw.id        AS sender_wallet_id,
         su.username  AS sender_username,
         rw.id        AS receiver_wallet_id,
         ru.username  AS receiver_username,
         CASE WHEN sw.user_id = $1 THEN 'outgoing' ELSE 'incoming' END AS direction
       FROM transactions t
       LEFT JOIN wallets sw ON sw.id = t.sender_wallet_id
       LEFT JOIN users   su ON su.id = sw.user_id
       JOIN  wallets rw ON rw.id = t.receiver_wallet_id
       JOIN  users   ru ON ru.id = rw.user_id
       WHERE sw.user_id = $1 OR rw.user_id = $1
       ORDER BY t.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

    const { rows: countRows } = await db.query(
      `SELECT COUNT(*) AS total
       FROM transactions t
       LEFT JOIN wallets sw ON sw.id = t.sender_wallet_id
       JOIN  wallets rw ON rw.id = t.receiver_wallet_id
       WHERE sw.user_id = $1 OR rw.user_id = $1`,
      [req.user.id]
    );

    const total      = parseInt(countRows[0].total);
    const totalPages = Math.ceil(total / limit);

    return res.json({
      transactions: rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT
         t.id, t.type, t.status, t.amount, t.currency, t.note, t.created_at,
         sw.id AS sender_wallet_id,   su.username AS sender_username,
         rw.id AS receiver_wallet_id, ru.username AS receiver_username
       FROM transactions t
       LEFT JOIN wallets sw ON sw.id = t.sender_wallet_id
       LEFT JOIN users   su ON su.id = sw.user_id
       JOIN  wallets rw ON rw.id = t.receiver_wallet_id
       JOIN  users   ru ON ru.id = rw.user_id
       WHERE t.id = $1
         AND (sw.user_id = $2 OR rw.user_id = $2)`,
      [req.params.id, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'transaction not found.' });
    }

    return res.json({ transaction: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
