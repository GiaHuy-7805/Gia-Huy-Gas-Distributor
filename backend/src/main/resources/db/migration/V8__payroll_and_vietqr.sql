-- ============================================================================
-- V8: Bảng lương & Chấm công nhân viên (nghỉ phép 3 ngày có lương không trùng lịch,
--     thưởng hiệu suất Top 1/2/3, ứng lương theo ngày công, thiếu quỹ/đền bù)
--     + Thanh toán VietQR động (MB Bank 070820057979) & Webhook tự động xác nhận.
-- ============================================================================

-- 1. Mở rộng constraint cho notifications và payments để hỗ trợ thanh toán VietQR
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS ck_notifications_type;
ALTER TABLE notifications ADD CONSTRAINT ck_notifications_type
    CHECK (type IN ('DEBT_DUE', 'LOW_STOCK', 'PAYMENT_QR'));

ALTER TABLE payments ALTER COLUMN method TYPE VARCHAR(20);
ALTER TABLE payments DROP CONSTRAINT IF EXISTS ck_payments_method;
ALTER TABLE payments ADD CONSTRAINT ck_payments_method
    CHECK (method IN ('CASH', 'VIETQR', 'TRANSFER'));

-- 2. Hồ sơ mức lương cơ bản & phụ cấp cho từng người giao hàng
CREATE TABLE staff_salary_profiles (
    delivery_person_id  UUID        PRIMARY KEY REFERENCES delivery_persons (id) ON DELETE CASCADE,
    base_salary         BIGINT      NOT NULL DEFAULT 7800000 CHECK (base_salary >= 0),
    standard_work_days  INT         NOT NULL DEFAULT 26 CHECK (standard_work_days BETWEEN 1 AND 31),
    fuel_allowance      BIGINT      NOT NULL DEFAULT 500000 CHECK (fuel_allowance >= 0),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO staff_salary_profiles (delivery_person_id, base_salary, standard_work_days, fuel_allowance)
SELECT id, 7800000, 26, 500000 FROM delivery_persons
ON CONFLICT (delivery_person_id) DO NOTHING;

-- 3. Cấu hình thưởng hiệu suất, chuyên cần, nghỉ phép có lương & quy tắc ứng lương
CREATE TABLE payroll_bonus_settings (
    id                        SMALLINT    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    top1_bonus                BIGINT      NOT NULL DEFAULT 1000000 CHECK (top1_bonus >= 0),
    top2_bonus                BIGINT      NOT NULL DEFAULT 600000 CHECK (top2_bonus >= 0),
    top3_bonus                BIGINT      NOT NULL DEFAULT 300000 CHECK (top3_bonus >= 0),
    min_orders_for_top        INT         NOT NULL DEFAULT 10 CHECK (min_orders_for_top >= 0),
    kpi_order_threshold       INT         NOT NULL DEFAULT 30 CHECK (kpi_order_threshold >= 0),
    kpi_bonus_per_order       BIGINT      NOT NULL DEFAULT 5000 CHECK (kpi_bonus_per_order >= 0),
    perfect_attendance_bonus  BIGINT      NOT NULL DEFAULT 300000 CHECK (perfect_attendance_bonus >= 0),
    max_paid_leave_days       INT         NOT NULL DEFAULT 3 CHECK (max_paid_leave_days BETWEEN 0 AND 15),
    min_work_days_for_advance INT         NOT NULL DEFAULT 7 CHECK (min_work_days_for_advance BETWEEN 1 AND 31),
    max_advance_percent       INT         NOT NULL DEFAULT 75 CHECK (max_advance_percent BETWEEN 10 AND 95),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO payroll_bonus_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4. Chấm công hàng ngày & Đăng ký nghỉ phép có lương (tối đa 3 ngày/tháng, KHÔNG TRÙNG NGÀY giữa các nhân viên)
CREATE TABLE staff_attendance (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_person_id  UUID        NOT NULL REFERENCES delivery_persons (id) ON DELETE CASCADE,
    work_date           DATE        NOT NULL,
    status              VARCHAR(20) NOT NULL CHECK (status IN ('FULL', 'HALF', 'PAID_LEAVE', 'UNPAID_LEAVE')),
    note                VARCHAR(255),
    updated_by          UUID        REFERENCES users (id),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (delivery_person_id, work_date)
);

-- Khóa cứng ở mức DB: trong cùng 1 ngày chỉ duy nhất 1 nhân viên được đăng ký nghỉ phép có lương (không trùng lịch)
CREATE UNIQUE INDEX uq_staff_attendance_paid_leave_date
    ON staff_attendance (work_date)
    WHERE status = 'PAID_LEAVE';

CREATE INDEX idx_staff_attendance_month ON staff_attendance (work_date, delivery_person_id);

-- 5. Ứng lương nhân viên (chỉ được ứng sau mốc ngày công & dưới % trần lương tích lũy)
CREATE TABLE staff_salary_advances (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_person_id  UUID        NOT NULL REFERENCES delivery_persons (id) ON DELETE CASCADE,
    payroll_month       VARCHAR(7)  NOT NULL,
    advance_date        DATE        NOT NULL,
    amount              BIGINT      NOT NULL CHECK (amount > 0),
    note                VARCHAR(255),
    created_by          UUID        REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_staff_advances_month ON staff_salary_advances (payroll_month, delivery_person_id);

-- 6. Thiếu quỹ / mất tiền / đền vỏ của nhân viên giao hàng
CREATE TABLE staff_cash_shortages (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_person_id  UUID        NOT NULL REFERENCES delivery_persons (id) ON DELETE CASCADE,
    incident_date       DATE        NOT NULL,
    payroll_month       VARCHAR(7)  NOT NULL,
    category            VARCHAR(25) NOT NULL DEFAULT 'CASH_LOSS' CHECK (category IN ('CASH_LOSS', 'SHELL_LOSS', 'OTHER')),
    amount              BIGINT      NOT NULL CHECK (amount > 0),
    repaid_amount       BIGINT      NOT NULL DEFAULT 0 CHECK (repaid_amount >= 0),
    resolution          VARCHAR(25) NOT NULL CHECK (resolution IN ('REPAID_SAME_DAY', 'DEDUCT_SALARY', 'INSTALLMENT')),
    monthly_deduction   BIGINT      NOT NULL DEFAULT 0 CHECK (monthly_deduction >= 0),
    status              VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'SETTLED')),
    note                VARCHAR(255),
    created_by          UUID        REFERENCES users (id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_staff_shortages_month ON staff_cash_shortages (payroll_month, delivery_person_id);

-- 7. Ghi nhận thưởng thêm & chốt bảng lương tháng
CREATE TABLE payroll_monthly_records (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_person_id  UUID        NOT NULL REFERENCES delivery_persons (id) ON DELETE CASCADE,
    payroll_month       VARCHAR(7)  NOT NULL,
    extra_bonus         BIGINT      NOT NULL DEFAULT 0 CHECK (extra_bonus >= 0),
    status              VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'FINALIZED')),
    finalized_at        TIMESTAMPTZ,
    finalized_by        UUID        REFERENCES users (id),
    note                VARCHAR(255),
    UNIQUE (delivery_person_id, payroll_month)
);

-- 8. Cấu hình tài khoản nhận VietQR (mặc định MB Bank 070820057979 - NGUYEN DANG GIA HUY)
CREATE TABLE vietqr_settings (
    id                    SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    bank_code             VARCHAR(20)  NOT NULL DEFAULT 'MB',
    bank_name             VARCHAR(100) NOT NULL DEFAULT 'MB Bank (Ngân hàng Quân Đội)',
    account_number        VARCHAR(40)  NOT NULL DEFAULT '070820057979',
    account_name          VARCHAR(120) NOT NULL DEFAULT 'NGUYEN DANG GIA HUY',
    template              VARCHAR(20)  NOT NULL DEFAULT 'compact2',
    auto_confirm_enabled  BOOLEAN      NOT NULL DEFAULT TRUE,
    webhook_api_key       VARCHAR(120) NOT NULL DEFAULT 'gia-huy-gas-vietqr-demo-key',
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);

INSERT INTO vietqr_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 9. Lịch sử giao dịch chuyển khoản VietQR (chống xử lý trùng theo reference_code)
CREATE TABLE vietqr_transactions (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id          UUID         REFERENCES orders (id) ON DELETE SET NULL,
    order_code        VARCHAR(50),
    reference_code    VARCHAR(100) NOT NULL UNIQUE,
    transfer_amount   BIGINT       NOT NULL,
    expected_amount   BIGINT,
    transfer_content  VARCHAR(255),
    bank_code         VARCHAR(20),
    account_number    VARCHAR(40),
    status            VARCHAR(25)  NOT NULL CHECK (status IN ('CONFIRMED', 'UNDERPAID', 'UNMATCHED', 'ALREADY_PAID')),
    is_demo           BOOLEAN      NOT NULL DEFAULT FALSE,
    received_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_vietqr_tx_order ON vietqr_transactions (order_id, received_at DESC);
