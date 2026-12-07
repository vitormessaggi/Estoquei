ALTER TABLE accounts
    ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'DONO',
    ADD COLUMN store_owner_id UUID REFERENCES accounts (id),
    ADD CONSTRAINT ck_accounts_role CHECK (role IN ('ADMIN', 'DONO', 'FUNCIONARIO')),
    ADD CONSTRAINT ck_accounts_store_scope CHECK (
        (role = 'FUNCIONARIO' AND store_owner_id IS NOT NULL AND store_owner_id <> id)
        OR (role IN ('ADMIN', 'DONO') AND store_owner_id IS NULL)
    );

ALTER TABLE accounts ALTER COLUMN role DROP DEFAULT;
