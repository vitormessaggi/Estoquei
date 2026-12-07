ALTER TABLE accounts ADD COLUMN store_status varchar(16) NOT NULL DEFAULT 'ATIVA'
    CHECK (store_status IN ('ATIVA','PAUSADA','DESATIVADA','EXCLUIDA')),
    ADD COLUMN expires_on date NOT NULL DEFAULT (CURRENT_DATE + 30);
ALTER TABLE stock_movements ADD COLUMN actor_email varchar(254);
CREATE TABLE purchase_orders (
    id uuid PRIMARY KEY, store_id uuid NOT NULL REFERENCES accounts(id),
    supplier varchar(160) NOT NULL, order_number varchar(80) NOT NULL,
    invoice varchar(80), created_at timestamptz NOT NULL,
    UNIQUE(store_id,supplier,order_number)
);
CREATE TABLE sale_lines (
    id uuid PRIMARY KEY, store_id uuid NOT NULL REFERENCES accounts(id),
    product_id uuid NOT NULL REFERENCES products(id), product_name varchar(160) NOT NULL,
    sku varchar(64) NOT NULL, platform varchar(20) NOT NULL,
    order_number varchar(80) NOT NULL, quantity bigint NOT NULL CHECK(quantity > 0),
    packed boolean NOT NULL, created_at timestamptz NOT NULL,
    UNIQUE(store_id,platform,order_number,product_id)
);
CREATE TABLE product_proposals (
    id uuid PRIMARY KEY, store_id uuid NOT NULL REFERENCES accounts(id),
    sku varchar(64) NOT NULL, name varchar(160) NOT NULL, author varchar(254) NOT NULL,
    status varchar(16) NOT NULL, created_at timestamptz NOT NULL
);
