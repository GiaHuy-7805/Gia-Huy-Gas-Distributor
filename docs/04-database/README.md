# Cơ Sở Dữ Liệu & Lược Đồ ERD (PostgreSQL 16 · Flyway V1–V11)

Hệ thống quản trị CSDL sử dụng **PostgreSQL 16**, quản lý phiên bản schema hoàn toàn tự động qua **Flyway** trong thư mục [`backend/src/main/resources/db/migration/`](../../backend/src/main/resources/db/migration/). Mọi migration `V1`–`V11` đều được kiểm chứng tự động bằng **Testcontainers PostgreSQL 16** trong bộ integration test Backend.

---

## 1. Lịch sử phiên bản Migration (`V1` → `V11`)

| Phiên bản | Tệp SQL | Nội dung thay đổi chính |
|---|---|---|
| `V1` | `V1__initial_schema.sql` | Khởi tạo toàn bộ bảng lõi: Auth/RBAC (`users`, `roles`, `permissions`, `refresh_tokens`), Danh mục & Kho (`warehouses`, `product_categories`, `brands`, `products`, `product_prices`, `inventory_balances`, `empty_shell_balances`, `inventory_movements`), Khách hàng & Giá thỏa thuận (`customers`, `customer_product_prices`), Giao nhận (`delivery_persons`, `delivery_assignments`), Đơn hàng & Vỏ (`orders`, `order_items`, `order_shell_resolutions`, `borrowed_shell_balances`, `borrowed_shell_transactions`), Hóa đơn (`invoices`, `invoice_revisions`, `invoice_items`), Công nợ & Thanh toán (`debt_cycles`, `receivables`, `payments`, `payment_allocations`, `order_payment_confirmations`), Thông báo, Cài đặt & Audit Log. |
| `V2` | `V2__initial_data.sql` | Seed dữ liệu cấu hình bắt buộc: 2 vai trò (`ADMIN`, `MANAGER`), danh sách quyền, tài khoản `admin`, 3 kho cố định (`WH-GAS`, `WH-GAO`, `WH-NUOC`), 4 loại hàng lõi (`GAS_LON`, `GAS_NHO`, `GAO`, `NUOC`), 8 ô giá vỏ và thông số hệ thống. |
| `V3` | `V3__db_baseline_fix.sql` | Cập nhật 8 mức giá vỏ mặc định, thêm trường `store_payout_amount`, `debt_reminder_days` và index SĐT khách hàng. |
| `V4` | `V4__shell_price_45kg.sql` | Đính chính 4 mức giá vỏ bình công nghiệp 45kg và ghi lịch sử `shell_price_history`. |
| `V5` | `V5__customer_status.sql` | Bổ sung trạng thái giao dịch khách hàng (`HOAT_DONG` / `NGUNG`) để khóa tạo đơn mới nhưng vẫn giữ lịch sử nợ/vỏ. |
| `V6` | `V6__stoves_and_parts.sql` | Thêm loại hàng `BEP_GAS`, `LINH_KIEN_BEP` và bảng `stove_part_compatibilities` ánh xạ linh kiện riêng theo từng mẫu bếp & linh kiện dùng chung bán lẻ. |
| `V7` | `V7__product_images.sql` | Bổ sung cột `image_url` cho bảng `products` (hỗ trợ ảnh preset hoặc ảnh nén Data URL lưu trực tiếp). |
| `V8` | `V8__payroll_and_vietqr.sql` | Thêm hệ thống **Bảng lương & Chấm công** (`payroll_bonus_settings`, `staff_salary_profiles`, `payroll_monthly_records`, `staff_attendance` kèm unique partial index `uq_staff_attendance_paid_leave_date` khóa trùng lịch nghỉ có lương giữa các nhân viên, `staff_salary_advances`, `staff_cash_shortages`) và **Thanh toán VietQR** (`vietqr_settings`, `vietqr_transactions`). |
| `V9` | `V9__payroll_proposals_and_overtime.sql` | Bổ sung giờ tăng ca (`overtime_hours`) cho `staff_attendance` và bảng `staff_payroll_adjustments` (luồng `MANAGER` đề xuất thưởng/phạt → `ADMIN` duyệt). |
| `V10` | `V10__rename_bep_gas_to_bep.sql` | Chuẩn hóa tên hiển thị danh mục & sản phẩm từ `Bếp gas` → `Bếp`, `Linh kiện bếp gas` → `Linh kiện bếp` để tối ưu tìm kiếm chuyên Gas. |
| `V11` | `V11__rice_retail_per_kg.sql` | Chuyển nhóm `GAO` sang quản lý theo đơn vị `kg` (quy đổi đơn giá niêm yết, giá thỏa thuận, tồn kho & lịch sử phát sinh kho về `kg`, nâng tồn tối thiểu lên `50 kg` = 2 bao chuẩn `25 kg`). |

---

## 2. Sơ đồ quan hệ thực thể tổng quan (ERD Mermaid)

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : defines
    USERS ||--o{ REFRESH_TOKENS : owns

    WAREHOUSES ||--o{ PRODUCT_CATEGORIES : holds
    PRODUCT_CATEGORIES ||--o{ PRODUCTS : classifies
    BRANDS ||--o{ PRODUCTS : manufactures
    PRODUCTS ||--o{ PRODUCT_PRICES : has_price_history
    PRODUCTS ||--o{ INVENTORY_BALANCES : tracks_full_stock
    PRODUCTS ||--o{ STOVE_PART_COMPATIBILITIES : stove_or_part
    WAREHOUSES ||--o{ EMPTY_SHELL_BALANCES : tracks_empty_shells

    CUSTOMERS ||--o{ CUSTOMER_PRODUCT_PRICES : negotiated_prices
    CUSTOMERS ||--o{ ORDERS : places
    CUSTOMERS ||--o{ BORROWED_SHELL_BALANCES : owes_shells
    CUSTOMERS ||--o{ RECEIVABLES : owes_money
    CUSTOMERS ||--o{ DEBT_CYCLES : monthly_cycles

    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDER_ITEMS ||--o{ ORDER_SHELL_RESOLUTIONS : resolves_shells
    ORDERS ||--o| INVOICES : issues
    INVOICES ||--o{ INVOICE_REVISIONS : versions
    INVOICE_REVISIONS ||--o{ INVOICE_ITEMS : snapshots
    ORDERS ||--o{ PAYMENTS : receives
    ORDERS ||--o{ VIETQR_TRANSACTIONS : tracks_qr
    ORDERS ||--o{ DELIVERY_ASSIGNMENTS : assigned_to

    DELIVERY_PERSONS ||--o{ DELIVERY_ASSIGNMENTS : delivers
    DELIVERY_PERSONS ||--o| STAFF_SALARY_PROFILES : salary_config
    DELIVERY_PERSONS ||--o{ PAYROLL_MONTHLY_RECORDS : monthly_sheet
    DELIVERY_PERSONS ||--o{ STAFF_ATTENDANCE : daily_work_and_leave
    DELIVERY_PERSONS ||--o{ STAFF_SALARY_ADVANCES : advances
    DELIVERY_PERSONS ||--o{ STAFF_CASH_SHORTAGES : cash_shortages
    DELIVERY_PERSONS ||--o{ STAFF_PAYROLL_ADJUSTMENTS : bonus_penalty_proposals
```

---

## 3. Các ràng buộc toàn vẹn dữ liệu nổi bật (Database-level Guarantees)

1. **Không xuất âm kho**: `inventory_balances.full_quantity >= 0` và `empty_shell_balances.quantity_on_hand >= 0` được ép bằng `CHECK` constraint kết hợp khóa cập nhật trong transaction.
2. **Khóa trùng lịch nghỉ phép có lương tuyệt đối**: Unique partial index `uq_staff_attendance_paid_leave_date ON staff_attendance (work_date) WHERE status = 'PAID_LEAVE'` đảm bảo dù 2 quản lý bấm cùng 1 thời điểm cũng không thể xếp 2 nhân viên nghỉ có lương trùng ngày.
3. **Chống cộng tiền trùng VietQR (Idempotency)**: `vietqr_transactions.reference_code` đặt `UNIQUE`, giúp webhook từ ngân hàng gọi lặp lại không bao giờ ghi nhận thanh toán 2 lần.
4. **Hóa đơn & sổ kho bất biến (Immutable Ledger)**: `inventory_movements`, `invoice_revisions` và `audit_logs` chỉ ghi thêm (`INSERT`), không sửa xóa lịch sử đối soát.
