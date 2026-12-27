# Hệ Thống Quản Lý & Vận Hành Kinh Doanh Gas Gia Huy

![CI](https://github.com/GiaHuy-7805/Gia-Huy-Gas-Distributor/actions/workflows/ci.yml/badge.svg)
![Java](https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker%20Compose-Full--Stack-2496ED?logo=docker&logoColor=white)

Ứng dụng web Full-Stack quản lý toàn diện hoạt động bán hàng, giao nhận, vỏ bình, tồn kho, công nợ, bếp & linh kiện, chấm công – bảng lương, thanh toán VietQR tự động và phân tích vận hành cho đại lý **Gas Gia Huy** (kinh doanh Gas dân dụng 12kg, Gas công nghiệp 45kg, Gạo bán lẻ theo kg, Nước uống và Bếp & Linh kiện tại Nha Trang — Khánh Hòa), triển khai theo chuẩn nghiệp vụ **Workflow v2**.

---

## Mục lục

- [1. Tính năng nổi bật](#1-tính-năng-nổi-bật)
- [2. Luồng vận hành chính (Workflow v2)](#2-luồng-vận-hành-chính-workflow-v2)
- [3. Kiến trúc & Công nghệ](#3-kiến-trúc--công-nghệ)
- [4. Cấu trúc dự án](#4-cấu-trúc-dự-án)
- [5. Cài đặt & Khởi chạy](#5-cài-đặt--khởi-chạy)
- [6. Biến môi trường](#6-biến-môi-trường)
- [7. Danh mục REST API (`/api/v1`)](#7-danh-mục-rest-api-apiv1)
- [8. Kiểm thử & CI/CD](#8-kiểm-thử--cicd)
- [9. Tài liệu tham khảo](#9-tài-liệu-tham-khảo)

---

## 1. Tính năng nổi bật

### Bán hàng, Tìm kiếm ưu tiên Gas & Giao nhận 1 bước (Workflow v2)
- **Phân quyền tinh gọn 2 vai trò (`ADMIN`, `MANAGER`)**: Chủ cửa hàng và Quản lý thao tác toàn bộ nghiệp vụ; người giao hàng được quản lý riêng trong danh bạ (`delivery_persons`), tích hợp trực tiếp tại trang **Người dùng** để gán đơn và tính lương mà không cần cấp tài khoản đăng nhập.
- **Lập đơn thông minh & Tìm kiếm chuyên Gas**:
  - Tự động ưu tiên sản phẩm **Gas 12kg / 45kg** lên đầu danh sách; khi gõ `"gas"` chỉ hiển thị bình gas, không lẫn bếp hay linh kiện.
  - Tự động áp **Giá thỏa thuận** riêng theo khách hàng (hoặc giá mặc định theo ngày hiệu lực), hỗ trợ **Đặt lại đơn gần nhất 1 chạm**.
  - **Gạo bán lẻ theo `kg` (mặc định 1 bao chuẩn `25 kg`)**: Chốt đơn giá trên `1 kg`, mặc định điền `25 kg` khi thêm vào đơn và cho phép chọn nhanh (`5 kg`, `10 kg`, `15 kg`, `25 kg`, `50 kg`) hoặc nhập tay số kg sớt lẻ bất kỳ; trừ kho chính xác theo `kg`.
- **Xác nhận đơn 1 bước & Tự tách đơn bổ sung**: Chốt đồng thời vỏ bình, tiền thu thực tế và lịch hẹn trả nợ (`due_date`). Khi tồn kho nhỏ hơn số đặt, hệ thống cho phép duyệt giảm kèm lý do và tự động tạo **Đơn bổ sung nháp** liên kết đơn gốc.

### Thanh toán VietQR động & Tự động xác nhận (MB Bank)
- Sinh mã **VietQR động** (chuẩn Napas 247 / MB Bank) gắn sẵn đúng số tiền cần thanh toán và nội dung mã đơn hàng ngay trên **hộp thoại thanh toán** và **hóa đơn in (`K58`, `K80`, `A5`, `A4`)**.
- Tích hợp **Webhook chuẩn SePay/Casso** (`POST /api/v1/payments/vietqr/webhook`, xác thực `X-Api-Key`, chống xử lý trùng theo `referenceCode`): khi khách chuyển khoản thành công, hệ thống tự động xác nhận hoàn thành đơn (hoặc ghi nhận thu nợ), trừ tồn kho và bắn thông báo thời gian thực (`PAYMENT_QR`) không cần quản lý xác nhận tay.

### Quản lý Vỏ bình (12kg & 45kg), Tồn kho kép & Bếp – Linh kiện
- Tách bạch tồn **Bình đầy** và **Vỏ rỗng** theo từng hãng gas và quy cách (`12kg`, `45kg`), khóa xuất âm kho ở cả DB và ứng dụng.
- Đầy đủ nghiệp vụ vỏ ngay trong đơn: **Đổi vỏ**, **Mua vỏ**, **Mượn vỏ** (theo dõi công nợ vỏ & thu hồi từng phần) và **Thu mua vỏ dư** (tự động hạch toán khoản cửa hàng chi trả tiền mặt lại khi tiền vỏ vượt tổng đơn).
- **Danh mục Bếp & Linh kiện (`/stoves`)**: Quản lý 22+ mẫu bếp (Namilux, Rinnai, Sunhouse, Paloma, Sakura, Bluestar, bếp khò công nghiệp) kèm ánh xạ linh kiện riêng theo từng mẫu bếp và linh kiện dùng chung bán lẻ (miếng đồng, điếu, kiềng, nút vặn, van dây...), hỗ trợ tải/nén ảnh sản phẩm trực tiếp.

### Bảng lương, Chấm công hàng ngày & Lịch nghỉ phép iOS Calendar (`/payroll`)
- **Chấm công hàng ngày**: Chấm công cho từng nhân viên hoặc lưu tất cả 1 chạm (`Đủ công`, `Nửa ngày`, `Nghỉ`), nhập giờ tăng ca (`overtimeHours`), tự động làm mờ nhân viên đã đăng ký nghỉ phép.
- **Lịch nghỉ phép kiểu iPhone Calendar**: Bảng lịch trực quan nguyên tháng; quy định tối đa **3 ngày nghỉ có lương/tháng** và **khóa trùng lịch ở mức CSDL** (unique partial index) không cho 2 nhân viên nghỉ có lương trùng cùng 1 ngày. Nhân viên nghỉ hôm nay được đẩy thông báo trực tiếp lên **Dashboard**.
- **Thưởng hiệu suất, Ứng lương & Thiếu quỹ**: Tự động liên kết đơn giao hoàn thành để tính thưởng Top 1/2/3, thưởng KPI và chuyên cần; kiểm soát ứng lương (`>= 7 ngày công`, tối đa `75%` lương đã làm); theo dõi thiếu quỹ/đền bù theo tháng.
- **Ma trận phân quyền chặt chẽ**: `MANAGER` chấm công, đăng ký nghỉ, tạo đề xuất thưởng/phạt (`PENDING`); chỉ `ADMIN` mới được khởi tạo bảng lương tháng, chỉnh sửa lương cơ bản, duyệt đề xuất, duyệt chốt bảng lương và xuất CSV toàn đại lý.

### Giao diện Light Blue / Dark Blue & Tối ưu Di động
- Thiết kế đồng bộ theo [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) với 2 theme **Light Blue** và **Dark Blue**, điểm nhấn **Orange** thương hiệu Gia Huy Gas, Sidebar tự mở rộng mượt khi hover/keyboard focus, biểu đồ doanh thu thống nhất toàn hệ thống và tối ưu hiển thị trên cả Desktop, Tablet và Điện thoại.

---

## 2. Luồng vận hành chính (Workflow v2)

```mermaid
flowchart TD
    A["Lập đơn mới<br/>(Ưu tiên Gas · Gạo mặc định 25kg/sớt lẻ · Giá thỏa thuận)"] --> B["Đơn NHÁP + Hóa đơn tạm tính<br/>(Kèm mã VietQR động)"]
    B -->|Chỉnh sửa| B
    B -->|Xóa đơn nháp| X["ĐÃ HỦY<br/>(Chỉ ADMIN tra cứu)"]
    B -->|Khách quét VietQR| Q["Webhook MB Bank / SePay<br/>(Tự động xác nhận + Thông báo)"]
    B -->|Xác nhận thủ công 1 bước| C{"Kiểm tồn kho<br/>& Xác nhận Vỏ / Tiền / Hẹn nợ"}
    Q --> D
    C -->|Thiếu tồn & duyệt giảm| S["Tự sinh Đơn bổ sung NHÁP<br/>(phần hàng còn thiếu)"]
    C -->|Đủ điều kiện| D["HOÀN THÀNH<br/>+ Hóa đơn chính thức"]
    D --> E["Trừ bình đầy / kg gạo · Cộng vỏ rỗng<br/>Ghi doanh thu tiền hàng"]
    D -->|Khách mượn vỏ| V["Công nợ vỏ bình<br/>(Thu hồi tại hồ sơ khách)"]
    D -->|Thanh toán thiếu| N["Công nợ tiền & Lịch hẹn nợ<br/>(Thu nợ · Nhắc chuông tự động)"]
    D -->|Đơn giao tận nơi| P["Chốt ca Shipper · Hiệu suất<br/>& Tính thưởng Bảng lương tháng"]
```

---

## 3. Kiến trúc & Công nghệ

| Tầng | Công nghệ & Thư viện |
|---|---|
| **Frontend (`frontend/`)** | React 19, TypeScript strict, Vite 8, React Router 7, Tailwind CSS 3.4, Radix UI, Lucide Icons, Recharts |
| **Backend (`backend/`)** | Java 21, Spring Boot 3.5, Spring Security (JWT Access Token + Refresh Token xoay vòng), Spring Data JPA, Spring JDBC, Flyway (`V1`–`V11`), SpringDoc OpenAPI / Swagger UI |
| **Cơ sở dữ liệu** | PostgreSQL 16 (lưu `TIMESTAMPTZ` UTC, tính báo cáo & chấm công theo múi giờ `Asia/Ho_Chi_Minh`) |
| **Đóng gói & Triển khai** | Multi-stage Docker (`maven` + `eclipse-temurin:21-jre-alpine`, `node:22-alpine` + `nginx:1.27-alpine`), Docker Compose Full-Stack 1 lệnh |
| **Kiểm thử & CI/CD** | JUnit 5, Spring MockMvc, **Testcontainers PostgreSQL 16**, Vitest 5, Testing Library, `oxlint`, `tsc --noEmit`, **GitHub Actions CI** |

---

## 4. Cấu trúc dự án

```text
Gia-Huy-Gas-Distributor/
├─ .github/workflows/ci.yml        # GitHub Actions CI: tự chạy test BE + FE khi push / PR
├─ docker-compose.yml              # Chạy trọn bộ Full-Stack (PostgreSQL + Backend + Frontend Nginx)
├─ DESIGN_SYSTEM.md                # Tài liệu chuẩn hóa Design System (Light/Dark Blue + Orange)
├─ backend/
│  ├─ Dockerfile                   # Multi-stage build Spring Boot JAR (Java 21 JRE Alpine)
│  ├─ pom.xml                      # Cấu hình Maven & phụ thuộc Spring Boot 3.5
│  └─ src/
│     ├─ main/java/com/giahuygas/  # Modules: auth, user, catalog (products/stoves), customer, order,
│     │                            # inventory, payment (VietQR), payroll, notification, report, setting, audit
│     ├─ main/resources/
│     │  ├─ application.yml        # Cấu hình DB, JWT, CORS theo biến môi trường
│     │  └─ db/migration/          # Flyway SQL migrations (V1 → V11)
│     └─ test/java/com/giahuygas/  # Integration tests trên PostgreSQL 16 (Testcontainers)
├─ frontend/
│  ├─ Dockerfile                   # Multi-stage build Vite SPA → Nginx 1.27 Alpine
│  ├─ nginx.conf                   # Reverse proxy /api/ -> backend:8080 & SPA fallback
│  └─ src/
│     ├─ app/                      # Router, phân quyền route, AppLayout, Auto-expand Sidebar, GlobalSearch
│     ├─ features/                 # 20+ module nghiệp vụ (orders, customers, payroll, stoves, reports, ...)
│     └─ shared/                   # httpClient, tokens.css, RevenueAreaChart, UI primitives responsive
├─ docker/
│  ├─ docker-compose.yml           # Compose chỉ bật riêng PostgreSQL 16 (cho Dev Mode)
│  └─ seed-demo-realistic.sql      # Dữ liệu demo thực tế (100 khách hàng, 60+ sản phẩm, 65+ đơn)
└─ docs/
   ├─ 01-nghiep-vu/                # Business rules, Phân quyền, Use case, Khảo sát
   ├─ 02-so-do/                    # Sơ đồ Mermaid (Use case, Activity, Kiến trúc)
   ├─ 04-database/                 # Tài liệu lược đồ DB & ERD Mermaid (V1–V11)
   ├─ 05-api/                      # Đặc tả REST API (`/api/v1` & Auth)
   └─ 06-demo/DEMO_SCRIPT.md       # Kịch bản thuyết trình 10 phút & Q&A phản biện
```

---

## 5. Cài đặt & Khởi chạy

### Cách 1 (Khuyến nghị): Chạy Full-Stack bằng 1 lệnh Docker Compose
Không cần cài Java hay Node.js trên máy — chỉ cần Docker Desktop:

```bash
docker compose up -d --build
```
- **Giao diện Web**: `http://localhost:3000`
- **Backend API & Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **PostgreSQL 16**: `localhost:5433` (`gas_gia_huy` / `gas_gia_huy_dev_123`)

### Cách 2: Chạy chế độ phát triển (Dev Mode)
```bash
# 1. Bật PostgreSQL 16
docker compose -f docker/docker-compose.yml up -d

# 2. Chạy Backend (Terminal 1)
cd backend && ./mvnw spring-boot:run

# 3. Chạy Frontend (Terminal 2)
cd frontend && npm install && npm run dev
```
Truy cập `http://localhost:5173`.

### Nạp dữ liệu Demo thực tế & Tài khoản đăng nhập
```bash
docker cp docker/seed-demo-realistic.sql gas-gia-huy-postgres:/tmp/seed-demo-realistic.sql
docker exec -e PGCLIENTENCODING=UTF8 gas-gia-huy-postgres psql -v ON_ERROR_STOP=1 -U gas_gia_huy -d gas_gia_huy -f /tmp/seed-demo-realistic.sql
```
*(Nếu chạy sau khi nạp seed cũ, chỉ cần khởi động lại `backend` để Flyway `V1`–`V11` tự động đồng bộ.)*

| Vai trò | Tài khoản | Mật khẩu | Phạm vi |
|---|---|---|---|
| **Chủ cửa hàng (`ADMIN`)** | `admin` | `Admin@123` | Toàn quyền hệ thống, duyệt bảng lương, cấu hình VietQR & Nhật ký |
| **Quản lý (`MANAGER`)** | `manager` | `Admin@123` | Bán hàng, giao nhận, kho, công nợ, chấm công, đề xuất thưởng/phạt, báo cáo |

---

## 6. Biến môi trường

| Biến | Mặc định (Docker) | Mô tả |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://postgres:5432/gas_gia_huy` | Chuỗi kết nối PostgreSQL 16 |
| `DB_USERNAME` / `DB_PASSWORD` | `gas_gia_huy` / `gas_gia_huy_dev_123` | Tài khoản CSDL |
| `JWT_SECRET` | *(32+ ký tự)* | Khóa ký JWT (bắt buộc đổi khi chạy production) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Danh sách origin cho phép gọi API |
| `VITE_API_BASE_URL` | `http://localhost:3000` | URL gốc API mà Frontend gọi |
| `VITE_USE_MOCK` | `false` | Đặt `true` để chạy bản mock độc lập không cần Backend |

---

## 7. Danh mục REST API (`/api/v1`)

Chi tiết đầy đủ xem tại [docs/05-api/v1-endpoints.md](./docs/05-api/v1-endpoints.md) và Swagger UI tại `/swagger-ui.html`.

- **Xác thực & Tài khoản**: `/api/v1/auth/**`, `/api/v1/users/**`
- **Danh mục, Bếp & Linh kiện**: `/api/v1/warehouses`, `/api/v1/categories`, `/api/v1/brands`, `/api/v1/products/**`, `/api/v1/stoves/**`
- **Kho & Vỏ bình**: `/api/v1/inventory/**`, `/api/v1/customers/{id}/return-shells`
- **Khách hàng, Đơn hàng & Công nợ**: `/api/v1/customers/**`, `/api/v1/orders/**`, `/api/v1/debts/**`
- **Thanh toán VietQR & Webhook**: `/api/v1/payments/vietqr/settings`, `/api/v1/payments/vietqr/orders/{orderId}`, `/api/v1/payments/vietqr/orders/{orderId}/simulate`, `/api/v1/payments/vietqr/webhook`
- **Bảng lương, Chấm công & Nghỉ phép**: `/api/v1/payroll`, `/api/v1/payroll/today-leaves`, `/api/v1/payroll/attendance/**`, `/api/v1/payroll/adjustments/**`, `/api/v1/payroll/advances`, `/api/v1/payroll/shortages/**`, `/api/v1/payroll/initialize`, `/api/v1/payroll/approve-all`
- **Báo cáo, Thông báo, Cài đặt & Nhật ký**: `/api/v1/dashboard`, `/api/v1/reports/**`, `/api/v1/notifications/**`, `/api/v1/settings/**`, `/api/v1/delivery-persons/**`, `/api/v1/audit-logs`

---

## 8. Kiểm thử & CI/CD

- **Frontend (`frontend/`)**:
  ```bash
  npm run typecheck && npm run lint && npx vitest run && npm run build
  ```
  - **38 file test · 359+ unit & integration tests** (Vitest + Testing Library), `tsc --noEmit` 0 lỗi, `oxlint` 0 lỗi.
- **Backend (`backend/`)**:
  ```bash
  ./mvnw test
  ```
  - **29+ integration tests chạy trên PostgreSQL 16 thật (Testcontainers + Flyway `V1`–`V11`)**: `AuthIntegrationTest` (18), `BusinessWorkflowIntegrationTest` (8), `PayrollAndVietQrIntegrationTest` (2), `GiaHuyGasApplicationTests` (1).
- **CI tự động**: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) tự động kiểm chứng cả Frontend & Backend trên mọi push/pull request.

---

## 9. Tài liệu tham khảo

- [Hệ thống thiết kế giao diện (Design System)](./DESIGN_SYSTEM.md)
- [Lược đồ CSDL & ERD (Flyway V1–V11)](./docs/04-database/README.md)
- [Đặc tả REST API `/api/v1`](./docs/05-api/v1-endpoints.md)
- [Kịch bản Demo & Q&A Bảo vệ đồ án](./docs/06-demo/DEMO_SCRIPT.md)
- [Tài liệu nghiệp vụ & Business Rules](./docs/01-nghiep-vu/Business%20rules)
