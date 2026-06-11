'use strict';

const { Pool } = require('pg');

const pool = new Pool({
  host:                    process.env.DB_HOST || 'localhost',
  port:                    parseInt(process.env.DB_PORT || '5432'),
  database:                process.env.DB_NAME || 'financial_api',
  user:                    process.env.DB_USER || 'postgres',
  password:                process.env.DB_PASSWORD || '',
  max:                     10,
  idleTimeoutMillis:       30_000,
  connectionTimeoutMillis: 5_000,
});

pool.connect((err, client, release) => {
  if (err) {
    console.error('postgres connection failed:', err.message);
    process.exit(1);
  }
  console.log('postgres connected');
  release();
});

const query = (text, params) => pool.query(text, params);

const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

module.exports = { query, withTransaction, pool };
