# Danh sách REST API v1 — Gas Gia Huy

Tất cả endpoint sử dụng khuôn JSON response thống nhất:
- **Thành công**: `{ "success": true, "data": ..., "message": "...", "timestamp": "..." }`
- **Lỗi**: `{ "success": false, "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] }, "timestamp": "..." }`

Swagger UI khi chạy Backend: `http://localhost:8080/swagger-ui.html`.

---

## 1. Xác thực, Tài khoản & Hệ thống

| Module | Method | Endpoint | Quyền yêu cầu | Mô tả |
|---|---|---|---|---|
| **Health** | GET | `/api/v1/health` | Công khai | Kiểm tra trạng thái máy chủ & DB |
| **Auth** | POST | `/api/v1/auth/login` | Công khai | Đăng nhập (`ADMIN`/`MANAGER`) |
| | POST | `/api/v1/auth/refresh` | Công khai | Xoay vòng refresh token (dùng 1 lần, phát hiện reuse) |
| | POST | `/api/v1/auth/logout` | Đã đăng nhập | Thu hồi refresh token |
| | GET | `/api/v1/auth/me` | Đã đăng nhập | Hồ sơ + vai trò + danh sách quyền |
| | POST | `/api/v1/auth/change-password` | Đã đăng nhập | Đổi mật khẩu, thu hồi phiên cũ |
| **Users** | GET / POST / PUT | `/api/v1/users[/{id}]` | `USER_READ` / `USER_WRITE` | Danh sách, tạo, sửa tài khoản |
| | PATCH | `/api/v1/users/{id}/roles` | `USER_WRITE` | Đổi vai trò (chặn tự đổi / bỏ ADMIN cuối) |
| | POST | `/api/v1/users/{id}/lock`, `/unlock` | `USER_WRITE` | Khóa / mở khóa tài khoản & thu hồi token |
| **Settings** | GET / PUT | `/api/v1/settings/store-profile` | `STORE_PROFILE_READ` / `WRITE` | Thông tin cửa hàng & khổ giấy in hóa đơn |
| | GET / PUT | `/api/v1/settings/parameters` | `SETTING_READ` / `WRITE` | Hạn mức nợ chung, ngày nhắc nợ, tồn tối thiểu, giá vỏ |
| | GET / PUT | `/api/v1/settings/shell-prices` | `SHELL_PRICE_READ` / `WRITE` | Bảng giá vỏ 8 ô (`12kg`/`45kg`) |
| **Delivery** | GET / POST / PUT | `/api/v1/delivery-persons[/{id}]` | `DELIVERY_PERSON_READ` / `WRITE` | Quản lý danh bạ nhân viên giao hàng |
| | PATCH | `/api/v1/delivery-persons/{id}/status` | `DELIVERY_PERSON_WRITE` | Đổi trạng thái đang làm / đã nghỉ |
| **Audit** | GET | `/api/v1/audit-logs` | `AUDIT_READ` (ADMIN) | Tra cứu nhật ký thao tác theo module, hành động, ngày |

---

## 2. Danh mục, Bếp & Linh kiện, Kho

| Module | Method | Endpoint | Quyền yêu cầu | Mô tả |
|---|---|---|---|---|
| **Catalog** | GET | `/api/v1/warehouses` | `CATALOG_READ` | Danh sách 3 kho (`WH-GAS`, `WH-GAO`, `WH-NUOC`) |
| | GET/POST/PUT/DELETE | `/api/v1/categories[/{id}]` | `CATALOG_READ` / `CATEGORY_WRITE` | Quản lý loại hàng & gán kho |
| | GET/POST/PUT/DELETE | `/api/v1/brands[/{id}]` | `CATALOG_READ` / `BRAND_WRITE` / `DELETE` | Quản lý thương hiệu |
| | GET/POST/PUT/DELETE | `/api/v1/products[/{id}]` | `CATALOG_READ` / `PRODUCT_WRITE` / `DELETE` | Quản lý sản phẩm (ưu tiên Gas lên đầu; tìm `gas` lọc sạch bếp/linh kiện) |
| | PATCH | `/api/v1/products/{id}/status` | `PRODUCT_WRITE` | Đổi trạng thái kinh doanh |
| | GET / POST | `/api/v1/products/{id}/prices` | `PRICE_READ` / `PRICE_WRITE` | Lịch sử & đặt giá mặc định theo ngày hiệu lực |
| **Stoves** | GET | `/api/v1/stoves` | `CATALOG_READ` | Danh mục bếp kèm linh kiện riêng & linh kiện dùng chung |
| | POST / DELETE | `/api/v1/stoves/compatibilities` | `PRODUCT_WRITE` | Gắn / gỡ ánh xạ linh kiện tương thích với mẫu bếp |
| **Inventory** | GET | `/api/v1/inventory` | `INVENTORY_READ` | Tồn kho bình đầy / kg gạo & vỏ rỗng |
| | POST | `/api/v1/inventory/receive` | `INVENTORY_WRITE` | Nhập kho (kèm quy đổi bao 25kg cho gạo) |
| | POST | `/api/v1/inventory/adjust` | `INVENTORY_WRITE` | Điều chỉnh tồn kho (bắt buộc lý do, không âm) |
| | GET | `/api/v1/inventory/movements` | `INVENTORY_READ` | Sổ phát sinh kho bất biến |

---

## 3. Khách hàng, Đơn hàng, Công nợ & VietQR

| Module | Method | Endpoint | Quyền yêu cầu | Mô tả |
|---|---|---|---|---|
| **Customers** | GET / POST / PUT | `/api/v1/customers[/{id}]` | `CUSTOMER_READ` / `WRITE` | Quản lý khách (`LE`, `QUAN`, `VANG_LAI`) |
| | PATCH | `/api/v1/customers/{id}/status` | `CUSTOMER_WRITE` | Đổi trạng thái `HOAT_DONG` / `NGUNG` |
| | PATCH | `/api/v1/customers/{id}/debt-mode` | `CUSTOMER_DEBT_MODE_WRITE` (ADMIN) | Bật/tắt chế độ nợ `THEO_KY` |
| | POST / PATCH | `/api/v1/customers/{id}/agreed-prices[/{priceId}/end]` | `CUSTOMER_PRICE_WRITE` | Thêm / kết thúc giá thỏa thuận theo khách |
| | POST | `/api/v1/customers/{customerId}/return-shells` | `SHELL_WRITE` | Thu hồi vỏ bình đang mượn |
| **Orders** | GET / POST / PUT | `/api/v1/orders[/{id}]` | `ORDER_READ` / `WRITE` | Danh sách, chi tiết, tạo & sửa đơn nháp |
| | POST | `/api/v1/orders/{id}/cancel` | `ORDER_CANCEL` | Hủy đơn nháp (`DRAFT`) |
| | POST | `/api/v1/orders/{id}/confirm` | `ORDER_WRITE` + `SHELL_WRITE` + `PAYMENT_WRITE` | Xác nhận 1 bước (thiếu tồn tự tách đơn bổ sung, vỏ, tiền, hẹn nợ, hóa đơn `OFFICIAL`) |
| **Debts** | GET | `/api/v1/debts`, `/api/v1/debts/summary` | `PAYMENT_READ` | Tra cứu & tổng hợp công nợ |
| | POST | `/api/v1/debts/{id}/payments` | `PAYMENT_WRITE` | Thu nợ & tự nâng ngưỡng sau 2 kỳ đúng hạn |
| **VietQR** | GET / PUT | `/api/v1/payments/vietqr/settings` | `ADMIN`/`MANAGER` (PUT: `ADMIN`) | Cấu hình tài khoản nhận chuyển khoản VietQR (MB Bank) |
| | GET | `/api/v1/payments/vietqr/orders/{orderId}` | `ADMIN`/`MANAGER` | Sinh ảnh mã VietQR động đúng số tiền cần thu |
| | POST | `/api/v1/payments/vietqr/orders/{orderId}/simulate` | `ADMIN`/`MANAGER` | Giả lập chuyển khoản thành công (chạy đúng luồng tự động xác nhận) |
| | POST | `/api/v1/payments/vietqr/webhook` | Header `X-Api-Key` / `Authorization` | Webhook chuẩn SePay/Casso tự động hoàn thành đơn hoặc thu nợ |

---

## 4. Bảng lương, Chấm công, Nghỉ phép & Báo cáo

| Module | Method | Endpoint | Quyền yêu cầu | Mô tả |
|---|---|---|---|---|
| **Payroll** | GET | `/api/v1/payroll?month=YYYY-MM` | `ADMIN`/`MANAGER` | Tổng hợp bảng lương tháng, hiệu suất Top 1/2/3, lịch nghỉ |
| | GET | `/api/v1/payroll/today-leaves` | `ADMIN`/`MANAGER` | Danh sách nhân viên nghỉ phép hôm nay (hiển thị trên Dashboard) |
| | POST | `/api/v1/payroll/initialize`, `/approve-all` | `ADMIN` | Khởi tạo & duyệt toàn bộ bảng lương tháng |
| | POST / DELETE | `/api/v1/payroll/attendance`, `/attendance/batch` | `ADMIN`/`MANAGER` | Chấm công ngày, tăng ca & đăng ký nghỉ 3 ngày có lương không trùng lịch |
| | POST | `/api/v1/payroll/adjustments` | `ADMIN`/`MANAGER` | Tạo đề xuất thưởng/phạt (`MANAGER`: `PENDING`, `ADMIN`: `APPROVED`) |
| | POST | `/api/v1/payroll/adjustments/{id}/review` | `ADMIN` | Duyệt / từ chối đề xuất thưởng/phạt |
| | POST | `/api/v1/payroll/advances` | `ADMIN`/`MANAGER` | Ghi nhận ứng lương (kiểm tra `>= 7 công`, tối đa `75%`) |
| | POST | `/api/v1/payroll/shortages[/{id}/repay]` | `ADMIN`/`MANAGER` | Ghi nhận & hoàn trả thiếu quỹ / đền bù |
| | PUT / POST | `/api/v1/payroll/staff/{id}[/finalize]`, `/settings` | `ADMIN` | Sửa lương cơ bản, chốt lương cá nhân, cấu hình chính sách thưởng |
| **Notifications** | GET / POST | `/api/v1/notifications`, `/{id}/read`, `/read-all` | `NOTIFICATION_READ` | Cảnh báo nợ đến hạn, tồn thấp, thanh toán VietQR |
| **Reports** | GET | `/api/v1/dashboard` | `REPORT_READ` | Chỉ số tổng quan trang chủ |
| | GET | `/api/v1/reports/revenue`, `/inventory`, `/debts` | `REPORT_READ` | Báo cáo doanh thu (BR-17), dòng tiền mặt, tồn kho, công nợ |
| | GET | `/api/v1/reports/shipper-settlement` | `REPORT_READ` | Bảng chốt giao nhận cuối ngày theo từng người giao |
| | GET | `/api/v1/reports/shipper-performance` | `REPORT_READ` | Báo cáo hiệu suất & xếp hạng nhân viên giao hàng |
| | GET | `/api/v1/reports/refill-reminders` | `REPORT_READ` | Gợi ý gọi lại khách đến chu kỳ sắp hết gas |
