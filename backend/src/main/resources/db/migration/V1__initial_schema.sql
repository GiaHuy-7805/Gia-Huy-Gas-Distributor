-- =====================================================================
-- V1__initial_schema.sql — GasGiaHuy Database Baseline (Database-First)
-- Chốt 2026-12-21. Thay thế hoàn toàn chuỗi V1-V7 theo module trước đây.
-- Chứa TOÀN BỘ cấu trúc bảng/constraint/index của hệ thống trong 1 file.
-- Không chứa dữ liệu (xem V2__initial_data.sql).
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- =====================================================================
-- NHÓM 1: AUTH (chỉ ADMIN/MANAGER đăng nhập)
-- =====================================================================

CREATE TABLE users (
    id                    UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    username              VARCHAR(50)  NOT NULL,
    password_hash         VARCHAR(100) NOT NULL,
    full_name             VARCHAR(150) NOT NULL,
    phone                 VARCHAR(20),
    email                 VARCHAR(150),
    status                VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    must_change_password  BOOLEAN      NOT NULL DEFAULT FALSE,
    last_login_at         TIMESTAMPTZ,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version               BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT ck_users_status CHECK (status IN ('ACTIVE', 'LOCKED'))
);

CREATE TABLE roles (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code         VARCHAR(30)  NOT NULL,
    name         VARCHAR(100) NOT NULL,
    description  VARCHAR(255),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version      BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_roles_code UNIQUE (code)
);

CREATE TABLE permissions (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code         VARCHAR(50)  NOT NULL,
    name         VARCHAR(150) NOT NULL,
    module       VARCHAR(50)  NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_permissions_code UNIQUE (code)
);

CREATE TABLE user_roles (
    user_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role_id  UUID NOT NULL REFERENCES roles (id) ON DELETE RESTRICT,
    PRIMARY KEY (user_id, role_id)
);
CREATE INDEX idx_user_roles_role ON user_roles (role_id);

CREATE TABLE role_permissions (
    role_id        UUID NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission_id  UUID NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);
CREATE INDEX idx_role_permissions_permission ON role_permissions (permission_id);

CREATE TABLE refresh_tokens (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash   VARCHAR(64)  NOT NULL,
    device_info  VARCHAR(255),
    expires_at   TIMESTAMPTZ  NOT NULL,
    revoked_at   TIMESTAMPTZ,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash)
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens (expires_at);

-- =====================================================================
-- NHÓM 2: KHO (warehouses) — tạo trước vì product_categories cần FK tới đây
-- =====================================================================

CREATE TABLE warehouses (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code        VARCHAR(20)  NOT NULL,
    name        VARCHAR(100) NOT NULL,
    address     VARCHAR(255),
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version     BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_warehouses_code UNIQUE (code)
);

-- =====================================================================
-- NHÓM 3: CATALOG/PRICING
-- =====================================================================

CREATE TABLE product_categories (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code               VARCHAR(30)  NOT NULL,
    name               VARCHAR(100) NOT NULL,
    warehouse_id       UUID         NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    min_stock_default  BIGINT       NOT NULL DEFAULT 10,
    is_active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version            BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_product_categories_code UNIQUE (code),
    CONSTRAINT ck_product_categories_min_stock CHECK (min_stock_default >= 0)
);

CREATE TABLE brands (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code         VARCHAR(30)  NOT NULL,
    name         VARCHAR(100) NOT NULL,
    description  VARCHAR(255),
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version      BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_brands_code UNIQUE (code)
);

CREATE TABLE products (
    id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    code                 VARCHAR(40)   NOT NULL,
    name                 VARCHAR(150)  NOT NULL,
    category_id          UUID          NOT NULL REFERENCES product_categories (id) ON DELETE RESTRICT,
    brand_id             UUID          NOT NULL REFERENCES brands (id) ON DELETE RESTRICT,
    unit                 VARCHAR(20)   NOT NULL,
    has_shell            BOOLEAN       NOT NULL DEFAULT FALSE,
    cylinder_weight_kg   NUMERIC(6,2),
    description          VARCHAR(255),
    is_active            BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    version              BIGINT        NOT NULL DEFAULT 0,
    CONSTRAINT uq_products_code UNIQUE (code),
    CONSTRAINT ck_products_cylinder_weight CHECK (cylinder_weight_kg IS NULL OR cylinder_weight_kg IN (12, 45)),
    CONSTRAINT ck_products_has_shell_weight CHECK ((has_shell = FALSE) OR (cylinder_weight_kg IS NOT NULL))
);
CREATE INDEX idx_products_category ON products (category_id);
CREATE INDEX idx_products_brand ON products (brand_id);

CREATE TABLE product_prices (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       UUID        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    unit_price       BIGINT      NOT NULL,
    effective_from   DATE        NOT NULL,
    effective_to     DATE,
    created_by       UUID        NOT NULL REFERENCES users (id),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    note             VARCHAR(255),
    CONSTRAINT ck_product_prices_amount CHECK (unit_price > 0),
    CONSTRAINT ck_product_prices_range CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT excl_product_prices_overlap EXCLUDE USING gist (
        product_id WITH =,
        daterange(effective_from, effective_to) WITH &&
    )
);
CREATE INDEX idx_product_prices_product_effective ON product_prices (product_id, effective_from);

-- =====================================================================
-- NHÓM 4: CUSTOMERS
-- =====================================================================

CREATE TABLE customers (
    id                           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code                         VARCHAR(20)  NOT NULL,
    name                         VARCHAR(150) NOT NULL,
    phone                        VARCHAR(20)  NOT NULL,
    address                      VARCHAR(255) NOT NULL,
    group_code                   VARCHAR(10)  NOT NULL,
    allow_debt                       BOOLEAN      NOT NULL,
    debt_mode                        VARCHAR(10)  NOT NULL DEFAULT 'TUNG_DON',
    concurrent_debt_threshold        INTEGER      NOT NULL DEFAULT 1,
    consecutive_full_ontime_payments INTEGER      NOT NULL DEFAULT 0,
    created_at                   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at                   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version                      BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_customers_code UNIQUE (code),
    CONSTRAINT ck_customers_group CHECK (group_code IN ('LE', 'QUAN', 'VANG_LAI')),
    CONSTRAINT ck_customers_debt_mode CHECK (debt_mode IN ('TUNG_DON', 'THEO_KY')),
    CONSTRAINT ck_customers_threshold CHECK (concurrent_debt_threshold >= 1),
    CONSTRAINT ck_customers_ontime_count CHECK (consecutive_full_ontime_payments >= 0),
    CONSTRAINT ck_customers_vang_lai_no_debt CHECK (group_code <> 'VANG_LAI' OR (allow_debt = FALSE AND debt_mode = 'TUNG_DON'))
);
CREATE INDEX idx_customers_group ON customers (group_code);

CREATE TABLE customer_product_prices (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id    UUID        NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    product_id     UUID        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    unit_price     BIGINT      NOT NULL,
    effective_from DATE        NOT NULL,
    effective_to   DATE,
    created_by     UUID        NOT NULL REFERENCES users (id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    note           VARCHAR(255),
    CONSTRAINT ck_cpp_amount CHECK (unit_price > 0),
    CONSTRAINT ck_cpp_range CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT excl_cpp_overlap EXCLUDE USING gist (
        customer_id WITH =,
        product_id WITH =,
        daterange(effective_from, effective_to) WITH &&
    )
);
CREATE INDEX idx_cpp_customer_product ON customer_product_prices (customer_id, product_id, effective_from);

-- =====================================================================
-- NHÓM 5: INVENTORY/CYLINDERS
-- =====================================================================

CREATE TABLE inventory_balances (
    warehouse_id   UUID        NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    product_id     UUID        NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    full_quantity  BIGINT      NOT NULL DEFAULT 0,
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    version        BIGINT      NOT NULL DEFAULT 0,
    PRIMARY KEY (warehouse_id, product_id),
    CONSTRAINT ck_inventory_balances_qty CHECK (full_quantity >= 0)
);

CREATE TABLE empty_shell_balances (
    warehouse_id        UUID         NOT NULL REFERENCES warehouses (id) ON DELETE RESTRICT,
    brand_id            UUID         NOT NULL REFERENCES brands (id) ON DELETE RESTRICT,
    cylinder_weight_kg  NUMERIC(6,2) NOT NULL,
    quantity_on_hand    BIGINT       NOT NULL DEFAULT 0,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version             BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (warehouse_id, brand_id, cylinder_weight_kg),
    CONSTRAINT ck_empty_shell_weight CHECK (cylinder_weight_kg IN (12, 45)),
    CONSTRAINT ck_empty_shell_qty CHECK (quantity_on_hand >= 0)
);

CREATE TABLE debt_cycles (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id    UUID        NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    cycle_start    DATE        NOT NULL,
    cycle_due_date DATE        NOT NULL,
    status         VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at      TIMESTAMPTZ,
    CONSTRAINT ck_debt_cycles_status CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT ck_debt_cycles_month_start CHECK (cycle_start = date_trunc('month', cycle_start)::date),
    CONSTRAINT ck_debt_cycles_month_end CHECK (cycle_due_date = (date_trunc('month', cycle_start) + INTERVAL '1 month' - INTERVAL '1 day')::date),
    CONSTRAINT uq_debt_cycles_customer_month UNIQUE (customer_id, cycle_start)
);
CREATE INDEX idx_debt_cycles_customer ON debt_cycles (customer_id, status);

CREATE TABLE delivery_persons (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    code        VARCHAR(20),
    full_name   VARCHAR(150) NOT NULL,
    phone       VARCHAR(20),
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    note        VARCHAR(255),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version     BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uq_delivery_persons_code UNIQUE (code)
);

-- =====================================================================
-- NHÓM 6: ORDERS/PAYMENTS/INVOICES/DELIVERY
-- =====================================================================

CREATE TABLE orders (
    id                            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    code                          VARCHAR(30) NOT NULL,
    customer_id                   UUID        NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    created_by                    UUID        NOT NULL REFERENCES users (id),
    order_status                  VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    payment_status                VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
    fulfillment_type              VARCHAR(10) NOT NULL,
    delivery_address_snapshot     VARCHAR(255),
    note                          VARCHAR(255),
    goods_amount                  BIGINT      NOT NULL DEFAULT 0,
    shell_charge_amount           BIGINT      NOT NULL DEFAULT 0,
    shell_buyback_credit_amount   BIGINT      NOT NULL DEFAULT 0,
    total_amount                  BIGINT      NOT NULL DEFAULT 0,
    parent_order_id               UUID        REFERENCES orders (id),
    cancelled_by                   UUID        REFERENCES users (id) ON DELETE RESTRICT,
    created_at                    TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at                  TIMESTAMPTZ,
    cancelled_at                  TIMESTAMPTZ,
    version                       BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT uq_orders_code UNIQUE (code),
    CONSTRAINT ck_orders_status CHECK (order_status IN ('DRAFT', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT ck_orders_payment_status CHECK (payment_status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID')),
    CONSTRAINT ck_orders_fulfillment CHECK (fulfillment_type IN ('PICKUP', 'DELIVERY')),
    CONSTRAINT ck_orders_amounts CHECK (goods_amount >= 0 AND shell_charge_amount >= 0 AND shell_buyback_credit_amount >= 0 AND total_amount >= 0),
    CONSTRAINT ck_orders_total_formula CHECK (total_amount = goods_amount + shell_charge_amount - shell_buyback_credit_amount),
    CONSTRAINT ck_orders_no_shell_cash_surplus CHECK (shell_buyback_credit_amount <= goods_amount + shell_charge_amount),
    CONSTRAINT ck_orders_completed_timestamp CHECK ((order_status = 'COMPLETED' AND completed_at IS NOT NULL) OR (order_status <> 'COMPLETED' AND completed_at IS NULL)),
    CONSTRAINT ck_orders_cancellation_metadata CHECK ((order_status = 'CANCELLED' AND cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL) OR (order_status <> 'CANCELLED' AND cancelled_at IS NULL AND cancelled_by IS NULL))
);
CREATE INDEX idx_orders_customer ON orders (customer_id);
CREATE INDEX idx_orders_status ON orders (order_status);
CREATE INDEX idx_orders_parent ON orders (parent_order_id);

CREATE TABLE order_items (
    id                            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                      UUID         NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_id                    UUID         NOT NULL REFERENCES products (id),
    product_code_snapshot         VARCHAR(40)  NOT NULL,
    product_name_snapshot         VARCHAR(150) NOT NULL,
    brand_name_snapshot           VARCHAR(100) NOT NULL,
    cylinder_weight_kg_snapshot   NUMERIC(6,2),
    unit_snapshot                 VARCHAR(20)  NOT NULL,
    quantity                      BIGINT       NOT NULL,
    original_requested_quantity   BIGINT       NOT NULL,
    quantity_adjusted_by           UUID         REFERENCES users (id) ON DELETE RESTRICT,
    quantity_adjusted_at           TIMESTAMPTZ,
    quantity_adjustment_reason     VARCHAR(255),
    unit_price_snapshot           BIGINT       NOT NULL,
    goods_amount                  BIGINT       NOT NULL DEFAULT 0,
    has_shell_snapshot            BOOLEAN      NOT NULL DEFAULT FALSE,
    shell_quantity                BIGINT       NOT NULL DEFAULT 0,
    shell_unit_price_snapshot     BIGINT,
    shell_charge_amount           BIGINT       NOT NULL DEFAULT 0,
    created_at                    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_order_items_qty CHECK (quantity > 0),
    CONSTRAINT ck_order_items_original_qty CHECK (original_requested_quantity >= quantity),
    CONSTRAINT ck_order_items_adjustment_metadata CHECK (
        (original_requested_quantity = quantity AND quantity_adjusted_by IS NULL AND quantity_adjusted_at IS NULL AND quantity_adjustment_reason IS NULL)
        OR
        (original_requested_quantity > quantity AND quantity_adjusted_by IS NOT NULL AND quantity_adjusted_at IS NOT NULL AND quantity_adjustment_reason IS NOT NULL)
    ),
    CONSTRAINT ck_order_items_amounts CHECK (unit_price_snapshot >= 0 AND goods_amount >= 0 AND shell_quantity >= 0 AND shell_charge_amount >= 0)
);
CREATE INDEX idx_order_items_order ON order_items (order_id);

CREATE TABLE order_shell_resolutions (
    id                                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_item_id                     UUID        NOT NULL REFERENCES order_items (id) ON DELETE CASCADE,
    resolution_type                   VARCHAR(20) NOT NULL,
    quantity                          BIGINT      NOT NULL,
    returned_brand_id                 UUID        REFERENCES brands (id),
    returned_brand_name_snapshot      VARCHAR(100),
    buyback_condition                 VARCHAR(20),
    buyback_unit_price_snapshot       BIGINT,
    adjustment_amount                 BIGINT      NOT NULL DEFAULT 0,
    confirmed_by                      UUID        NOT NULL REFERENCES users (id),
    confirmed_at                      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_osr_type CHECK (resolution_type IN ('COLLECTED', 'BORROWED', 'BUYBACK')),
    CONSTRAINT ck_osr_qty CHECK (quantity > 0),
    CONSTRAINT ck_osr_buyback_condition CHECK (buyback_condition IS NULL OR buyback_condition IN ('SAME_BRAND_NEW', 'SAME_BRAND_USED', 'OTHER_BRAND'))
);
CREATE INDEX idx_osr_order_item ON order_shell_resolutions (order_item_id);

CREATE TABLE borrowed_shell_balances (
    customer_id          UUID         NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    cylinder_weight_kg   NUMERIC(6,2) NOT NULL,
    quantity_outstanding BIGINT       NOT NULL DEFAULT 0,
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version              BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (customer_id, cylinder_weight_kg),
    CONSTRAINT ck_bsb_weight CHECK (cylinder_weight_kg IN (12, 45)),
    CONSTRAINT ck_bsb_qty CHECK (quantity_outstanding >= 0)
);

CREATE TABLE borrowed_shell_transactions (
    id                     UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id            UUID         NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    cylinder_weight_kg     NUMERIC(6,2) NOT NULL,
    txn_type               VARCHAR(20)  NOT NULL,
    quantity               BIGINT       NOT NULL,
    source_resolution_id   UUID         REFERENCES order_shell_resolutions (id),
    actor_id               UUID         NOT NULL REFERENCES users (id),
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_bst_weight CHECK (cylinder_weight_kg IN (12, 45)),
    CONSTRAINT ck_bst_type CHECK (txn_type IN ('LEND', 'RETURN', 'REVERSAL')),
    CONSTRAINT ck_bst_qty CHECK (quantity > 0)
);
CREATE UNIQUE INDEX uq_bst_lend_per_resolution ON borrowed_shell_transactions (source_resolution_id)
    WHERE txn_type = 'LEND' AND source_resolution_id IS NOT NULL;

CREATE TABLE inventory_movements (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id        UUID         NOT NULL REFERENCES warehouses (id),
    movement_type       VARCHAR(30)  NOT NULL,
    stock_type          VARCHAR(20)  NOT NULL,
    product_id          UUID         REFERENCES products (id),
    brand_id            UUID         REFERENCES brands (id),
    cylinder_weight_kg  NUMERIC(6,2),
    quantity_delta      BIGINT       NOT NULL,
    reference_type      VARCHAR(30)  NOT NULL,
    reference_id        UUID         NOT NULL,
    created_by          UUID         NOT NULL REFERENCES users (id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    note                VARCHAR(255),
    CONSTRAINT ck_inv_mov_stock_type CHECK (stock_type IN ('FULL_PRODUCT', 'EMPTY_SHELL')),
    CONSTRAINT ck_inv_mov_identity CHECK (
        (stock_type = 'FULL_PRODUCT' AND product_id IS NOT NULL AND brand_id IS NULL AND cylinder_weight_kg IS NULL)
        OR
        (stock_type = 'EMPTY_SHELL' AND product_id IS NULL AND brand_id IS NOT NULL AND cylinder_weight_kg IS NOT NULL)
    )
);
CREATE INDEX idx_inv_mov_warehouse_created ON inventory_movements (warehouse_id, created_at);
CREATE UNIQUE INDEX uq_inv_mov_full ON inventory_movements (reference_type, reference_id, product_id)
    WHERE stock_type = 'FULL_PRODUCT';
CREATE UNIQUE INDEX uq_inv_mov_shell ON inventory_movements (reference_type, reference_id, brand_id, cylinder_weight_kg)
    WHERE stock_type = 'EMPTY_SHELL';

CREATE TABLE delivery_assignments (
    id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id             UUID        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    delivery_person_id   UUID        NOT NULL REFERENCES delivery_persons (id),
    assigned_by          UUID        NOT NULL REFERENCES users (id),
    assigned_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    unassigned_at        TIMESTAMPTZ
);
CREATE UNIQUE INDEX uq_delivery_assignments_active ON delivery_assignments (order_id) WHERE unassigned_at IS NULL;

CREATE TABLE order_payment_confirmations (
    id                         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                   UUID        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    cash_received_amount       BIGINT      NOT NULL,
    confirmed_by               UUID        NOT NULL REFERENCES users (id),
    confirmed_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    corrects_confirmation_id   UUID        REFERENCES order_payment_confirmations (id),
    reason                     VARCHAR(255),
    note                       VARCHAR(255),
    CONSTRAINT ck_opc_amount CHECK (cash_received_amount >= 0),
    CONSTRAINT ck_opc_reason_required CHECK (corrects_confirmation_id IS NULL OR reason IS NOT NULL)
);
CREATE INDEX idx_opc_order ON order_payment_confirmations (order_id, confirmed_at);
CREATE UNIQUE INDEX uq_opc_corrected_once ON order_payment_confirmations (corrects_confirmation_id)
    WHERE corrects_confirmation_id IS NOT NULL;

CREATE TABLE payments (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Optional source order; payment_allocations records actual receivable distribution.
    order_id      UUID        REFERENCES orders (id),
    customer_id   UUID        NOT NULL REFERENCES customers (id),
    amount        BIGINT      NOT NULL,
    method        VARCHAR(10) NOT NULL DEFAULT 'CASH',
    received_by   UUID        NOT NULL REFERENCES users (id),
    received_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_payments_amount CHECK (amount > 0),
    CONSTRAINT ck_payments_method CHECK (method = 'CASH')
);
CREATE INDEX idx_payments_order ON payments (order_id);
CREATE INDEX idx_payments_customer ON payments (customer_id);

CREATE TABLE receivables (
    id                                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                            UUID        NOT NULL REFERENCES orders (id),
    customer_id                         UUID        NOT NULL REFERENCES customers (id),
    debt_cycle_id                       UUID        REFERENCES debt_cycles (id),
    amount_due                          BIGINT      NOT NULL,
    amount_paid                         BIGINT      NOT NULL DEFAULT 0,
    status                              VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    due_date                            DATE        NOT NULL,
    credit_limit_snapshot               BIGINT      NOT NULL,
    outstanding_before_snapshot         BIGINT      NOT NULL,
    outstanding_after_snapshot          BIGINT      NOT NULL,
    over_limit_flag                     BOOLEAN     NOT NULL DEFAULT FALSE,
    concurrent_debt_count_snapshot      INTEGER     NOT NULL DEFAULT 0,
    over_concurrent_threshold_flag      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at                          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_receivables_order UNIQUE (order_id),
    CONSTRAINT ck_receivables_status CHECK (status IN ('OPEN', 'PARTIALLY_PAID', 'PAID')),
    CONSTRAINT ck_receivables_amount CHECK (amount_due > 0 AND amount_paid >= 0 AND amount_paid <= amount_due)
);
CREATE INDEX idx_receivables_customer ON receivables (customer_id, status);
CREATE INDEX idx_receivables_cycle ON receivables (debt_cycle_id);

CREATE TABLE payment_allocations (
    id                 UUID   PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id         UUID   NOT NULL REFERENCES payments (id),
    receivable_id      UUID   NOT NULL REFERENCES receivables (id),
    amount_allocated   BIGINT NOT NULL,
    CONSTRAINT uq_payment_allocations_payment_receivable UNIQUE (payment_id, receivable_id),
    CONSTRAINT ck_pa_amount CHECK (amount_allocated > 0)
);
CREATE INDEX idx_pa_payment ON payment_allocations (payment_id);
CREATE INDEX idx_pa_receivable ON payment_allocations (receivable_id);

-- Bộ đếm số hóa đơn theo ngày; service tăng trong transaction tạo đơn.
CREATE TABLE invoice_number_counters (
    invoice_date DATE PRIMARY KEY,
    last_number INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_invoice_number_counters_nonnegative CHECK (last_number >= 0)
);

-- invoices: current_revision_id được thêm FK bằng ALTER TABLE ở cuối file
-- (vì invoice_revisions tham chiếu ngược lại invoices — phụ thuộc vòng).
CREATE TABLE invoices (
    id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id             UUID        NOT NULL REFERENCES orders (id),
    invoice_number       VARCHAR(20) NOT NULL,
    status               VARCHAR(20) NOT NULL DEFAULT 'PROVISIONAL',
    current_revision_id  UUID,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    issued_at            TIMESTAMPTZ,
    CONSTRAINT uq_invoices_order UNIQUE (order_id),
    CONSTRAINT uq_invoices_number UNIQUE (invoice_number),
    CONSTRAINT ck_invoices_status CHECK (status IN ('PROVISIONAL', 'OFFICIAL'))
);

CREATE TABLE invoice_revisions (
    id                           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id                   UUID        NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
    revision_no                  INTEGER     NOT NULL,
    revision_status              VARCHAR(20) NOT NULL,
    customer_name_snapshot       VARCHAR(150) NOT NULL,
    customer_address_snapshot    VARCHAR(255),
    store_name_snapshot          VARCHAR(150) NOT NULL,
    store_address_snapshot       VARCHAR(255) NOT NULL,
    store_phone_snapshot         VARCHAR(50),
    store_tax_code_snapshot      VARCHAR(30),
    goods_amount                 BIGINT      NOT NULL,
    shell_charge_amount          BIGINT      NOT NULL,
    shell_buyback_credit_amount  BIGINT      NOT NULL,
    total_amount                 BIGINT      NOT NULL,
    note_snapshot                TEXT,
    created_by                   UUID        NOT NULL REFERENCES users (id),
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    reason                       VARCHAR(255),
    CONSTRAINT uq_invoice_revisions_no UNIQUE (invoice_id, revision_no),
    CONSTRAINT ck_invoice_revisions_status CHECK (revision_status IN ('PROVISIONAL', 'OFFICIAL'))
);

CREATE TABLE invoice_items (
    id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    revision_id              UUID        NOT NULL REFERENCES invoice_revisions (id) ON DELETE CASCADE,
    line_no                  INTEGER     NOT NULL,
    line_type                VARCHAR(30) NOT NULL,
    source_order_item_id     UUID        REFERENCES order_items (id),
    product_code_snapshot    VARCHAR(40),
    product_name_snapshot    VARCHAR(150),
    brand_snapshot           VARCHAR(100),
    size_snapshot            NUMERIC(6,2),
    description_snapshot     TEXT        NOT NULL,
    unit_snapshot            VARCHAR(20),
    quantity                 BIGINT,
    unit_price               BIGINT,
    line_amount              BIGINT      NOT NULL,
    metadata_snapshot        JSONB,
    CONSTRAINT uq_invoice_items_line UNIQUE (revision_id, line_no),
    CONSTRAINT ck_invoice_items_type CHECK (line_type IN ('PRODUCT', 'SHELL_CHARGE', 'SHELL_BUYBACK_CREDIT', 'DISCOUNT', 'OTHER'))
);

ALTER TABLE invoices
    ADD CONSTRAINT fk_invoices_current_revision
    FOREIGN KEY (current_revision_id) REFERENCES invoice_revisions (id);

-- =====================================================================
-- NHÓM 7: AUDIT/SETTINGS
-- =====================================================================

CREATE TABLE audit_logs (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id    UUID        REFERENCES users (id) ON DELETE SET NULL,
    action           VARCHAR(50) NOT NULL,
    entity_type      VARCHAR(50) NOT NULL,
    entity_id        VARCHAR(100) NOT NULL,
    before_data      JSONB,
    after_data       JSONB,
    ip_address       VARCHAR(45),
    user_agent       VARCHAR(255),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_logs (created_at);

CREATE TABLE store_profile (
    id               INTEGER      PRIMARY KEY,
    name             VARCHAR(150) NOT NULL,
    address          VARCHAR(255) NOT NULL,
    phone            VARCHAR(50),
    tax_code         VARCHAR(30),
    tax_code_is_placeholder BOOLEAN NOT NULL DEFAULT FALSE,
    invoice_footer   TEXT,
    paper_size       VARCHAR(10)  NOT NULL DEFAULT 'A5',
    updated_by       UUID         NOT NULL REFERENCES users (id),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version          BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_store_profile_singleton CHECK (id = 1)
);

CREATE TABLE system_settings (
    key          VARCHAR(50) PRIMARY KEY,
    value        JSONB       NOT NULL,
    updated_by   UUID        NOT NULL REFERENCES users (id),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE credit_limit_history (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    old_amount   BIGINT      NOT NULL,
    new_amount   BIGINT      NOT NULL,
    changed_by   UUID        NOT NULL REFERENCES users (id),
    changed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    note         VARCHAR(255)
);

CREATE TABLE shell_price_settings (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    cylinder_weight_kg  NUMERIC(6,2) NOT NULL,
    price_type          VARCHAR(30)  NOT NULL,
    amount              BIGINT,
    updated_by          UUID         NOT NULL REFERENCES users (id),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_shell_price_settings UNIQUE (cylinder_weight_kg, price_type),
    CONSTRAINT ck_shell_price_weight CHECK (cylinder_weight_kg IN (12, 45)),
    CONSTRAINT ck_shell_price_type CHECK (price_type IN ('SELL_TO_CUSTOMER', 'BUYBACK_SAME_BRAND_NEW', 'BUYBACK_SAME_BRAND_USED', 'BUYBACK_OTHER_BRAND')),
    CONSTRAINT ck_shell_price_amount CHECK (amount IS NULL OR amount > 0)
);

CREATE TABLE shell_price_history (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    price_type          VARCHAR(30)  NOT NULL,
    cylinder_weight_kg  NUMERIC(6,2) NOT NULL,
    old_amount          BIGINT,
    new_amount          BIGINT       NOT NULL,
    changed_by          UUID         NOT NULL REFERENCES users (id),
    changed_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    note                VARCHAR(255)
);

CREATE TABLE notifications (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(30) NOT NULL,
    reference_type  VARCHAR(30),
    reference_id    UUID,
    milestone       VARCHAR(30),
    message         TEXT        NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_notifications_type CHECK (type IN ('DEBT_DUE', 'LOW_STOCK'))
);
CREATE UNIQUE INDEX uq_notifications_reference_milestone
    ON notifications (type, reference_type, reference_id, milestone)
    WHERE reference_type IS NOT NULL AND reference_id IS NOT NULL AND milestone IS NOT NULL;

CREATE TABLE notification_reads (
    notification_id  UUID        NOT NULL REFERENCES notifications (id) ON DELETE CASCADE,
    user_id          UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    read_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (notification_id, user_id)
);