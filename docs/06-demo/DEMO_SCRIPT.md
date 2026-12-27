# Kịch Bản Demo & Bảo Vệ Đồ Án (10 Phút) — Gas Gia Huy

Tài liệu hướng dẫn trình diễn trọn vẹn hệ thống **Full-Stack (React 19 + Spring Boot 3.5 + PostgreSQL 16 + Docker Compose)** trên bộ dữ liệu vận hành thực tế Nha Trang, kèm bộ câu hỏi phản biện thường gặp của Hội đồng chấm đồ án năm 4.

---

## 0. Chuẩn bị trước giờ thuyết trình (1 phút)

1. Khởi chạy toàn bộ hệ thống bằng **1 lệnh Docker Compose**:
   ```bash
   docker compose up -d --build
   ```
2. (Tùy chọn) Nạp lại dữ liệu mẫu sạch trước khi lên bảo vệ:
   ```bash
   docker cp docker/seed-demo-realistic.sql gas-gia-huy-postgres:/tmp/seed-demo-realistic.sql
   docker exec -e PGCLIENTENCODING=UTF8 gas-gia-huy-postgres psql -v ON_ERROR_STOP=1 -U gas_gia_huy -d gas_gia_huy -f /tmp/seed-demo-realistic.sql
   ```
3. Mở sẵn trình duyệt tại `http://localhost:3000` (và tab phụ `http://localhost:8080/swagger-ui.html` để trình bày REST API khi hội đồng hỏi).
4. **Tài khoản demo**:
   - Chủ cửa hàng (`ADMIN`): `admin` / `Admin@123`
   - Quản lý (`MANAGER`): `manager` / `Admin@123`

---

## 1. Tổng quan giao diện Light/Dark Blue, Sidebar & Dashboard (1.5 phút)

- Đăng nhập `admin` / `Admin@123` → giới thiệu giao diện **Light Blue / Dark Blue** (bấm chuyển đổi theme ngay trên thanh trên) và **Sidebar tự mở rộng khi lia chuột**.
- Chỉ ra **4 thẻ KPI** có sparkline, **biểu đồ doanh thu Orange** so sánh kỳ trước, **biểu đồ tròn tình trạng đơn**, **Thao tác nhanh** và **Cảnh báo quan trọng** (hiển thị cả nhân viên đang nghỉ phép hôm nay, công nợ quá hạn, hàng dưới tồn tối thiểu).
- Thu nhỏ trình duyệt sang **chế độ di động (390px)** để chứng minh giao diện responsive hoàn chỉnh, không lệch hay tràn màn hình.

---

## 2. Lập đơn thông minh: Ưu tiên Gas + Gạo sớt lẻ theo kg + Giá thỏa thuận (2 phút)

- Bấm **Tạo đơn hàng** → chọn khách quán (`QUAN`) → chỉ ra tính năng **Đặt lại đơn gần nhất 1 chạm**.
- Bấm ô **2. Hàng hóa**:
  - Cho hội đồng thấy danh sách luôn ưu tiên **Gas 12kg / 45kg** lên đầu; gõ **`gas`** chỉ trả về bình gas, tuyệt đối không lẫn bếp hay linh kiện.
  - Chọn **Gas Petrolimex 12kg** → hệ thống tự động khóa và áp **Giá thỏa thuận**.
  - Gõ chọn **Gạo Nàng Hoa** → hệ thống tự điền mặc định **`25 kg` (1 bao chuẩn)** theo đơn giá `1 kg` (`21.200đ/kg`), bấm chip **`10 kg`** để minh họa **sớt lẻ từ bao 25kg** (`212.000đ`) và trừ tồn kho chính xác `10 kg`.
- Bấm **Tạo đơn nháp** → sinh ngay hóa đơn tạm tính.

---

## 3. Thanh toán VietQR động & Tự động xác nhận không cần thao tác tay (1.5 phút)

- Mở chi tiết đơn vừa tạo → bấm **Thanh toán QR**:
  - Hiển thị mã **VietQR động (MB Bank)** nạp sẵn chính xác số tiền đơn hàng và mã đơn (`DH-...`).
  - Bấm **Giả lập khách chuyển khoản thành công** → hệ thống gọi đúng luồng xử lý webhook, tự động chuyển đơn sang **Hoàn thành (`PAID`)**, trừ tồn kho (`kg` gạo / bình gas) và bắn **thông báo thời gian thực trên chuông** (`PAYMENT_QR`).
- Bấm **In hóa đơn** → cho thấy mã VietQR được nhúng trực tiếp ngay trên mẫu in hóa đơn `K80`/`A5`/`A4`.

---

## 4. Xử lý thiếu hàng (Tách đơn bổ sung), Công nợ & Thu hồi vỏ (1.5 phút)

- Mở đơn nháp có số đặt vượt tồn → bấm **Xác nhận** → tick duyệt giảm kèm lý do → hệ thống hoàn thành phần có sẵn và **tự tách phần thiếu thành Đơn bổ sung nháp**.
- Vào **Khách hàng (`/customers`)** → lọc khách đang nợ tiền / đang mượn vỏ → mở ngăn chi tiết để demo **Thu nợ tiền mặt** và **Thu hồi vỏ mượn**.

---

## 5. Bếp & Linh kiện + Bảng lương, Chấm công & Lịch nghỉ phép (2 phút)

- Mở nhanh **Bếp & Linh kiện (`/stoves`)**: giới thiệu danh mục 22 mẫu bếp và ánh xạ linh kiện thay thế riêng/dùng chung bán lẻ.
- Mở **Bảng lương & Chấm công (`/payroll`)**:
  - Tab **Lịch nghỉ phép**: mở lịch tháng kiểu **iPhone Calendar**, chọn 1 ngày đã có nhân viên nghỉ có lương và thử đăng ký trùng cho nhân viên thứ 2 → **hệ thống chặn và hiện thông báo đỏ nổi (bấm vào xem chi tiết quy định 3 ngày có lương/tháng không trùng lịch)**.
  - Tab **Chấm công**: cho thấy nhân viên nghỉ phép được làm mờ tự động; chấm công + tăng ca và bấm **Lưu chấm công tất cả**.
  - Tab **Bảng lương tháng**: chỉ ra thưởng hiệu suất Top 1/2/3 liên kết từ đơn giao thật, kiểm soát ứng lương (`>= 7 công`, `<= 75%`), bấm in **Phiếu lương** và giới thiệu ma trận phân quyền `ADMIN` vs `MANAGER`.

---

## 6. Báo cáo chốt ca Shipper, Nhắc gọi gas & Nhật ký kiểm toán (1.5 phút)

- Vào **Báo cáo (`/reports`)**:
  - **Doanh thu**: đối soát tiền hàng (BR-17) vs dòng tiền mặt ròng (gồm tiền vỏ & chi thu mua vỏ).
  - **Chốt giao nhận cuối ngày**: tổng hợp tiền nộp két & vỏ 12kg/45kg theo từng shipper.
  - **Nhắc gọi lại khách sắp hết gas**: phân tích chu kỳ tiêu thụ, cảnh báo khách quá chu kỳ kèm nút tạo đơn nhanh.
- Vào **Nhật ký (`/audit-log`)** để chứng minh mọi thao tác quan trọng đều có dấu vết kiểm toán.

---

## 7. Bộ câu hỏi phản biện hội đồng thường hỏi (Q&A)

1. **Tại sao người giao hàng (`delivery_persons`) không cấp tài khoản đăng nhập (`users`)?**
   - Theo khảo sát thực tế tại đại lý Gas Gia Huy, người giao hàng đi giao liên tục bằng xe máy và chủ yếu mang phiếu giấy/gọi điện về cửa hàng; việc quản lý tập trung qua 2 vai trò `ADMIN` và `MANAGER` giảm sai sót nhập liệu, đồng thời vẫn gắn chặt `delivery_person_id` vào mọi đơn hàng để đối soát tiền két, hiệu suất và tính lương chính xác.
2. **Nếu 2 quản lý cùng đăng ký nghỉ phép có lương cho 2 nhân viên vào cùng 1 ngày thì tránh race condition thế nào?**
   - Ngoài kiểm tra ở tầng Service, PostgreSQL được gắn **unique partial index** `uq_staff_attendance_paid_leave_date ON staff_attendance (work_date) WHERE status = 'PAID_LEAVE'`, đảm bảo tuyệt đối ở tầng CSDL không bao giờ ghi trùng.
3. **Bán lẻ gạo sớt từ bao 25kg thì xử lý tồn kho thế nào để không bị số lẻ thập phân?**
   - Hệ thống quy chuẩn đơn vị gốc của nhóm `GAO` là **`kg` nguyên (`BIGINT`)** và định giá theo `1 kg`; khi nhập kho hỗ trợ quy đổi nhanh theo bao (`+25 kg = 1 bao`), khi lập đơn mặc định `25 kg` nhưng cho phép sớt lẻ bất kỳ số `kg` (5kg, 10kg...) → tồn kho luôn chính xác tuyệt đối đến từng `kg`, không sai số dấu phẩy động.
4. **Thanh toán VietQR ngoài demo có kết nối thật với ngân hàng được không?**
   - Có. Endpoint `POST /api/v1/payments/vietqr/webhook` đã xây dựng đúng chuẩn nhận webhook của **SePay / Casso** (xác thực `X-Api-Key`, tách mã đơn `DH-...` từ nội dung chuyển khoản, chống cộng trùng bằng `UNIQUE(reference_code)`). Khi đưa lên thực tế chỉ cần trỏ domain HTTPS và gắn API Key là chạy thật 100%.
5. **Hệ thống đảm bảo chất lượng phần mềm và khả năng mở rộng ra sao?**
   - Toàn bộ nghiệp vụ cốt lõi được phủ bằng **359+ Frontend tests (Vitest)** và **29+ Backend integration tests chạy trên PostgreSQL 16 thật (Testcontainers)**, tự động chạy qua **GitHub Actions CI** và đóng gói sẵn **Docker Compose Full-Stack**.
