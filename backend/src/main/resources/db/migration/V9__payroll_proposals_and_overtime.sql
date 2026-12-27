-- ============================================================================
-- V9: Nâng cấp Bảng lương & Chấm công:
--     1) Giờ tăng ca theo ngày trên staff_attendance
--     2) Đề xuất thưởng / phạt (Manager đề xuất -> PENDING, Admin duyệt -> APPROVED)
-- ============================================================================

ALTER TABLE staff_attendance
    ADD COLUMN IF NOT EXISTS overtime_hours NUMERIC(4, 1) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0 AND overtime_hours <= 16);

CREATE TABLE IF NOT EXISTS payroll_adjustments (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_person_id  UUID         NOT NULL REFERENCES delivery_persons (id) ON DELETE CASCADE,
    payroll_month       VARCHAR(7)   NOT NULL,
    kind                VARCHAR(15)  NOT NULL CHECK (kind IN ('BONUS', 'PENALTY')),
    amount              BIGINT       NOT NULL CHECK (amount > 0),
    reason              VARCHAR(255) NOT NULL,
    status              VARCHAR(15)  NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    proposed_by         UUID         NOT NULL REFERENCES users (id),
    reviewed_by         UUID         REFERENCES users (id),
    reviewed_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_adjustments_month
    ON payroll_adjustments (payroll_month, delivery_person_id);
