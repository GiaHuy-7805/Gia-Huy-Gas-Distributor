# Danh sách REST API v1 — GasGiaHuy

Tất cả endpoint sử dụng khuôn response chuẩn:
- Thành công: `{ "success": true, "data": ..., "message": "...", "timestamp": "..." }`
- Lỗi: `{ "success": false, "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] }, "timestamp": "..." }`

Swagger UI khi chạy Backend: `http://localhost:8080/swagger-ui.html`.

| Module | Method | Endpoint | Quyền yêu cầu | Mô tả |
|---|---|---|---|---|
| **Health** | GET | `/api/v1/health` | Công khai | Kiểm tra trạng thái máy chủ |
| **Auth** | POST | `/api/v1/auth/login` | Công khai | Đăng nhập (`ADMIN`/`MANAGER`) |
| | POST | `/api/v1/auth/refresh` | Công khai | Xoay vòng refresh token (dùng 1 lần) |
| | POST | `/api/v1/auth/logout` | Đã đăng nhập | Thu hồi refresh token |
| | GET | `/api/v1/auth/me` | Đã đăng nhập | Hồ sơ + vai trò + danh sách quyền |
| | POST | `/api/v1/auth/change-password` | Đã đăng nhập | Đổi mật khẩu, thu hồi phiên cũ |
| **Users** | GET | `/api/v1/users` | `USER_READ` | Danh sách tài khoản |
| | POST | `/api/v1/users` | `USER_WRITE` | Tạo tài khoản `ADMIN`/`MANAGER` |
| | PUT | `/api/v1/users/{id}` | `USER_WRITE` | Sửa thông tin tài khoản |
| | PATCH | `/api/v1/users/{id}/roles` | `USER_WRITE` | Đổi vai trò (chặn tự đổi / bỏ ADMIN cuối) |
| | POST | `/api/v1/users/{id}/lock` | `USER_WRITE` | Khóa tài khoản & thu hồi token |
| | POST | `/api/v1/users/{id}/unlock` | `USER_WRITE` | Mở khóa tài khoản |
| **Settings** | GET / PUT | `/api/v1/settings/store-profile` | `STORE_PROFILE_READ` / `WRITE` | Thông tin cửa hàng & mẫu hóa đơn |
| | GET / PUT | `/api/v1/settings/parameters` | `SETTING_READ` / `WRITE` | Hạn mức nợ chung, ngày nhắc nợ, tồn tối thiểu, giá vỏ 8 ô |
| | GET / PUT | `/api/v1/settings/shell-prices` | `SHELL_PRICE_READ` / `WRITE` | Bảng giá vỏ 8 ô (12kg/45kg) |
| **Delivery** | GET | `/api/v1/delivery-persons` | `DELIVERY_PERSON_READ` | Danh bạ người giao hàng |
| | POST / PUT | `/api/v1/delivery-persons[/{id}]` | `DELIVERY_PERSON_WRITE` | Thêm/sửa người giao |
| | PATCH | `/api/v1/delivery-persons/{id}/status` | `DELIVERY_PERSON_WRITE` | Đổi trạng thái làm việc |
| **Catalog** | GET | `/api/v1/warehouses` | `CATALOG_READ` | Danh sách 3 kho (`WH-GAS`, `WH-GAO`, `WH-NUOC`) |
| | GET/POST/PUT/DELETE | `/api/v1/categories[/{id}]` | `CATALOG_READ` / `CATEGORY_WRITE` | Quản lý loại hàng & gán kho |
| | GET/POST/PUT/DELETE | `/api/v1/brands[/{id}]` | `CATALOG_READ` / `BRAND_WRITE` / `BRAND_DELETE` | Quản lý thương hiệu |
| | GET/POST/PUT/DELETE | `/api/v1/products[/{id}]` | `CATALOG_READ` / `PRODUCT_WRITE` / `PRODUCT_DELETE` | Quản lý sản phẩm |
| | PATCH | `/api/v1/products/{id}/status` | `PRODUCT_WRITE` | Đổi trạng thái kinh doanh |
| | GET / POST | `/api/v1/products/{id}/prices` | `PRICE_READ` / `PRICE_WRITE` | Lịch sử & đặt giá mặc định theo ngày hiệu lực |
| **Inventory** | GET | `/api/v1/inventory` | `INVENTORY_READ` | Tồn kho bình đầy & vỏ rỗng |
| | POST | `/api/v1/inventory/receive` | `INVENTORY_WRITE` | Nhập kho |
| | POST | `/api/v1/inventory/adjust` | `INVENTORY_WRITE` | Điều chỉnh tồn kho (bắt buộc lý do, không âm) |
| | GET | `/api/v1/inventory/movements` | `INVENTORY_READ` | Sổ phát sinh kho |
| **Customers** | GET / POST / PUT | `/api/v1/customers[/{id}]` | `CUSTOMER_READ` / `CUSTOMER_WRITE` | Khách hàng (`LE`, `QUAN`, `VANG_LAI`) |
| | PATCH | `/api/v1/customers/{id}/debt-mode` | `CUSTOMER_DEBT_MODE_WRITE` | Bật/tắt chế độ `THEO_KY` (chỉ ADMIN) |
| | POST | `/api/v1/customers/{id}/agreed-prices` | `CUSTOMER_PRICE_WRITE` | Thêm giá thỏa thuận khách `QUAN` |
| | PATCH | `/api/v1/customers/{id}/agreed-prices/{priceId}/end` | `CUSTOMER_PRICE_WRITE` | Kết thúc hiệu lực giá thỏa thuận |
| **Orders** | GET / POST / PUT | `/api/v1/orders[/{id}]` | `ORDER_READ` / `ORDER_WRITE` | Danh sách, chi tiết, tạo & sửa đơn nháp |
| | POST | `/api/v1/orders/{id}/cancel` | `ORDER_CANCEL` | Hủy đơn nháp (`DRAFT`) |
| | POST | `/api/v1/orders/{id}/confirm` | `ORDER_WRITE` + `SHELL_WRITE` + `PAYMENT_WRITE` | Xác nhận đơn 1 bước (tồn, thiếu hàng, vỏ, tiền, nợ, hóa đơn `OFFICIAL`) |
| | POST | `/api/v1/customers/{customerId}/return-shells` | `SHELL_WRITE` | Thu hồi vỏ mượn |
| **Debts** | GET | `/api/v1/debts`, `/api/v1/debts/summary` | `PAYMENT_READ` | Tra cứu & tổng hợp công nợ |
| | POST | `/api/v1/debts/{id}/payments` | `PAYMENT_WRITE` | Thu nợ tiền mặt & cập nhật chuỗi trả đúng hạn |
| | POST | `/api/v1/orders/{orderId}/payment-confirmations` | `PAYMENT_WRITE` | Hiệu chỉnh xác nhận tiền (giữ lịch sử, bắt buộc lý do) |
| **Notifications** | GET | `/api/v1/notifications` | `NOTIFICATION_READ` | Thông báo nhắc nợ 3 mốc & tồn thấp (đọc riêng theo user) |
| | POST | `/api/v1/notifications/{id}/read`, `/read-all` | `NOTIFICATION_READ` | Đánh dấu đã đọc |
| **Reports** | GET | `/api/v1/dashboard` | `REPORT_READ` | Chỉ số tổng quan trang chủ |
| | GET | `/api/v1/reports/revenue` | `REPORT_READ` | Báo cáo doanh thu tiền hàng & đối soát tiền mặt |
| | GET | `/api/v1/reports/inventory` | `REPORT_READ` | Báo cáo tồn kho & gợi ý nhập hàng |
| **Audit** | GET | `/api/v1/audit-logs` | `AUDIT_READ` | Tra cứu nhật ký thao tác (chỉ ADMIN) |
