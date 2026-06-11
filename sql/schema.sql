DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS wallets      CASCADE;
DROP TABLE IF EXISTS users        CASCADE;

CREATE TABLE users (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    username      VARCHAR(50)   NOT NULL UNIQUE,
    email         VARCHAR(120)  NOT NULL UNIQUE,
    password_hash TEXT          NOT NULL,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE wallets (
    id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    currency   CHAR(3)       NOT NULL DEFAULT 'EUR',
    balance    NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT wallets_balance_non_negative CHECK (balance >= 0),
    CONSTRAINT wallets_currency_upper       CHECK (currency = UPPER(currency)),
    UNIQUE (user_id, currency)
);

CREATE TABLE transactions (
    id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_wallet_id   UUID          REFERENCES wallets(id) ON DELETE SET NULL,
    receiver_wallet_id UUID          NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
    amount             NUMERIC(18,2) NOT NULL,
    currency           CHAR(3)       NOT NULL,
    type               VARCHAR(20)   NOT NULL,
    status             VARCHAR(20)   NOT NULL DEFAULT 'completed',
    note               TEXT,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT transactions_amount_positive CHECK (amount > 0)
);

CREATE INDEX idx_wallets_user         ON wallets(user_id);
CREATE INDEX idx_tx_sender            ON transactions(sender_wallet_id);
CREATE INDEX idx_tx_receiver          ON transactions(receiver_wallet_id);
CREATE INDEX idx_tx_created           ON transactions(created_at DESC);
