# Kịch Bản Demo & Bảo Vệ Đồ Án (5 Phút) — Gas Gia Huy

Tài liệu này hướng dẫn trình diễn nhanh toàn bộ luồng nghiệp vụ **Workflow v2** chạy thật Full-Stack (**React + Spring Boot + PostgreSQL 16**) trên bộ dữ liệu vận hành Nha Trang đã nạp sẵn (`docker/seed-demo-realistic.sql`).

---

## 0. Chuẩn bị trước khi lên trình chiếu (30 giây)

1. Bật PostgreSQL Docker:
   ```powershell
   docker compose -f docker/docker-compose.yml up -d
   ```
2. Nạp sạch dữ liệu mẫu chuẩn UTF-8 (nếu cần làm mới trước buổi demo):
   ```powershell
   docker cp docker\seed-demo-realistic.sql gas-gia-huy-postgres:/tmp/seed-demo-realistic.sql
   docker exec -e PGCLIENTENCODING=UTF8 gas-gia-huy-postgres psql -v ON_ERROR_STOP=1 -U gas_gia_huy -d gas_gia_huy -f /tmp/seed-demo-realistic.sql
   ```
3. Chạy Backend (`backend/`): `.\mvnw.cmd spring-boot:run` → xác nhận `http://localhost:8080/api/v1/health`.
4. Chạy Frontend (`frontend/`): `npm run dev` → mở `http://localhost:5173`.
5. **Tài khoản demo:**
   - Chủ cửa hàng (`ADMIN`): `admin` / `Admin@123`
   - Quản lý (`MANAGER`): `manager` / `Admin@123`

---

## 1. Tổng quan vận hành & Chuông cảnh báo (45 giây)

- Đăng nhập `admin` / `Admin@123` → vào **Trang chủ (`/dashboard`)**:
  - Chỉ ra **4 KPI chính**: Doanh thu hôm nay (tách riêng tiền hàng BR-17), Số đơn hôm nay, Tồn bình đầy / Vỏ rỗng (5 mã dưới mức tối thiểu), Nợ đến hạn / quá hạn.
  - Bấm biểu tượng **Chuông thông báo** góc trên phải → giới thiệu hệ thống tự đồng bộ 3 mốc nhắc nợ (*Quá hạn*, *Đến hạn hôm nay*, *Sắp đến hạn 1–3 ngày*) và cảnh báo tồn kho thấp.

---

## 2. Tạo đơn mới & Đặt lại đơn gần nhất trong 1 click (60 giây)

- Vào **Đơn hàng (`/orders`)** → bấm **+ Tạo đơn**:
  - Gõ tìm một khách quán (ví dụ **Quán Phở / Cơm tấm** `KH0101`…) → chỉ ra thông tin **Ngưỡng đơn nợ**, **Chế độ công nợ** (`Theo từng đơn` / `Theo kỳ tháng`) và nút **Đặt lại đơn gần nhất** để điền nhanh mặt hàng khách hay gọi.
  - Chọn **Gas 12kg Petrolimex** → hệ thống **tự động áp Giá thỏa thuận (595.000đ)** (khóa không cho sửa tay, kèm badge xanh *Giá thỏa thuận*), tăng/giảm **Vỏ kèm theo** cùng hàng, chọn hình thức giao nhận → bấm **Tạo đơn nháp** (sinh số hóa đơn tạm tính `YYYYMMDD-xxx`, chưa trừ kho, chưa phát sinh nợ).

---

## 3. Xác nhận đơn 1 bước khi THIẾU HÀNG → Sinh đơn bổ sung (60 giây)

- Quay lại danh sách **Đơn hàng**:
  - Bấm trực tiếp vào dòng **`DH-NHAP-001`** (đặt **6 bình Gas 45kg PV Gas**, tồn kho hiện chỉ còn **4 bình**).
  - Bấm **Xác nhận** → hệ thống tự phát hiện thiếu 2 bình, khóa nút Xác nhận cho tới khi quản lý tick duyệt giảm & nhập lý do.
  - Sau khi duyệt → bấm **Xác nhận**: hệ thống tự chuyển thẳng về danh sách **Đơn hàng**, hiển thị toast thông báo đơn gốc đã hoàn thành (4 bình) và **tự động tạo đơn nháp bổ sung (2 bình)** gắn nhãn `Bổ sung cho #...`!

---

## 4. Khách hàng, Công nợ & Thu hồi vỏ mượn (60 giây)

- Vào **Khách hàng (`/customers`)** (100 khách hàng Nha Trang: 60 lẻ, 30 quán, 10 vãng lai):
  - Tick lọc **Có công nợ** hoặc **Đang mượn vỏ**, bấm vào một khách → mở ngăn chi tiết gồm 3 tab **Công nợ · Đơn hàng · Vỏ bình**.
  - Demo **Thu nợ tiền mặt** một khoản quá hạn → số dư công nợ giảm ngay lập tức và lưu lịch sử phân bổ.
  - Chuyển sang tab **Vỏ bình** → demo **Thu hồi vỏ mượn** → tồn vỏ rỗng trong kho tăng tương ứng.

---

## 5. Báo cáo doanh thu, Đối soát tiền mặt & Nhật ký kiểm toán (45 giây)

- Vào **Báo cáo (`/reports`)**:
  - Tab **Doanh thu**: chỉ ra biểu đồ so sánh kỳ trước, cơ cấu `LE / QUAN`, và thẻ **Đối soát dòng tiền mặt trong kỳ** (phân tách rõ *Doanh thu tiền hàng BR-17* vs *Tiền mặt thực thu / Tiền bán vỏ / Chi thu mua vỏ trả khách / Tiền mặt ròng tại két*) + nút **Xuất CSV**.
  - Tab **Kho** & **Công nợ**: xem danh sách hàng dưới mức tối thiểu và khách nợ nhiều nhất.
- Vào **Nhật ký (`/audit-log`)**:
  - Lọc theo **Hành động** (`Thêm / Sửa / Hủy`) hoặc **Module** (`Đơn hàng`) → chứng minh mọi thao tác đều có vết kiểm toán; nhắc thêm nếu đăng nhập `manager` sẽ bị chặn quyền xem Nhật ký và Cài đặt hệ thống (RBAC từ Backend).
