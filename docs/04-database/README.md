# Database baseline — GasGiaHuy

## Nguồn chuẩn

- `backend/src/main/resources/db/migration/V1__initial_schema.sql` hiện được thay bằng baseline schema đầy đủ cho các module Auth, Catalog, Customer, Inventory, Debt, Order, Payment, Invoice, Audit, Settings và Notification.
- `backend/src/main/resources/db/migration/V2__initial_data.sql` seed role ADMIN/MANAGER, permissions, tài khoản ADMIN, 3 warehouses, 4 categories, 8 vị trí giá vỏ (V2 để trống tiền), hạn mức nợ chung và store profile.
- `backend/src/main/resources/db/migration/V3__db_baseline_fix.sql` điền 8 giá vỏ, thêm tiền cửa hàng trả lại khách, `debt_reminder_days` và index số điện thoại khách.
- `backend/src/main/resources/db/migration/V4__shell_price_45kg.sql` đính chính 4 giá vỏ 45kg và ghi `shell_price_history`; giá ADMIN đã tự sửa không bị ghi đè.
- Mọi thay đổi tiếp theo phải là migration mới từ `V5+` (không sửa ngược `V1`–`V4` đã phát hành).

## schema-reference.sql

File schema-reference cũ người dùng cung cấp là dump từ schema trước khi sửa. Không được dùng nó làm căn cứ xác nhận schema mới. Chỉ tạo lại sau khi:
1. Tạo database PostgreSQL 16 sạch.
2. Áp dụng thành công V1 và V2 bằng Flyway.
3. Kiểm tra `flyway_schema_history` có V1/V2 với `success = true`.
4. Xuất `pg_dump --schema-only` từ database đó.

Đến khi hoàn tất các bước trên, V1 là nguồn schema dạng SQL cần review; chưa có bản pg_dump mới được xác minh.

## Trạng thái kiểm chứng

Repository baseline được cập nhật theo các quyết định nghiệp vụ đã chốt. Việc chạy PostgreSQL 16/Flyway integration test chưa được thực hiện trong môi trường chỉnh sửa này. Không được coi schema-reference cũ hoặc code commit là bằng chứng rằng migration đã chạy trên database local của người dùng.

## Kiểm tra an toàn

Database Docker `gas_gia_huy` (port host 5433) là môi trường phát triển mới, trước đó `flyway_schema_history` trả về 0 dòng. Database PostgreSQL cũ phải được giữ nguyên; không áp dụng migration mới lên database đó khi chưa kiểm tra trạng thái Flyway và backup.
