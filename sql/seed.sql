INSERT INTO users (id, username, email, password_hash) VALUES
(
    'a1000000-0000-0000-0000-000000000001',
    'alice',
    'alice@example.com',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'
),
(
    'a1000000-0000-0000-0000-000000000002',
    'bob',
    'bob@example.com',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'
);

INSERT INTO wallets (id, user_id, currency, balance) VALUES
(
    'b1000000-0000-0000-0000-000000000001',
    'a1000000-0000-0000-0000-000000000001',
    'EUR',
    1500.00
),
(
    'b1000000-0000-0000-0000-000000000002',
    'a1000000-0000-0000-0000-000000000002',
    'EUR',
    800.00
);
