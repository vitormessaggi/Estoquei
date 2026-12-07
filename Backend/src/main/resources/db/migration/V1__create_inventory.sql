CREATE TABLE accounts (
    id UUID PRIMARY KEY,
    email VARCHAR(254) NOT NULL CONSTRAINT uq_accounts_email UNIQUE,
    store_name VARCHAR(160) NOT NULL,
    password_hash VARCHAR(100) NOT NULL
);

CREATE TABLE products (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts (id),
    sku VARCHAR(64) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description VARCHAR(1000),
    minimum_stock BIGINT NOT NULL CHECK (minimum_stock >= 0),
    stock BIGINT NOT NULL CHECK (stock >= 0),
    active BOOLEAN NOT NULL,
    CONSTRAINT uq_products_account_sku UNIQUE (account_id, sku)
);

CREATE INDEX ix_products_account_name ON products (account_id, name, id);

CREATE TABLE stock_movements (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products (id),
    request_id UUID NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('ENTRADA', 'SAIDA')),
    quantity BIGINT NOT NULL CHECK (quantity > 0),
    balance_after BIGINT NOT NULL CHECK (balance_after >= 0),
    reason VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_movements_product_request UNIQUE (product_id, request_id)
);

CREATE INDEX ix_movements_product_time ON stock_movements (product_id, created_at DESC, id DESC);
