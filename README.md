# Hệ Thống Quản Lý & Vận Hành Kinh Doanh Gas Gia Huy

Ứng dụng web Full-Stack quản lý toàn diện hoạt động bán hàng, giao nhận, vỏ bình, tồn kho, công nợ, bếp & linh kiện, chấm công – bảng lương, thanh toán VietQR động và phân tích vận hành cho đại lý **Gas Gia Huy** (kinh doanh Gas dân dụng 12kg, Gas công nghiệp 45kg, Gạo bán lẻ theo kg, Nước uống và Bếp & Linh kiện tại Nha Trang — Khánh Hòa).

- **Website Production (Vercel)**: https://gasgiahuy.vercel.app
- **Backend REST API (Render)**: https://giahuygas-api.onrender.com

---

## Mục lục

- [1. Tính năng nổi bật](#1-tính-năng-nổi-bật)
- [2. Luồng vận hành chính](#2-luồng-vận-hành-chính)
- [3. Kiến trúc & Công nghệ](#3-kiến-trúc--công-nghệ)
- [4. Cấu trúc dự án](#4-cấu-trúc-dự-án)
- [5. Cài đặt & Khởi chạy](#5-cài-đặt--khởi-chạy)
- [6. Triển khai Cloud Production (0đ)](#6-triển-khai-cloud-production-0đ)
- [7. Biến môi trường](#7-biến-môi-trường)
- [8. Danh mục REST API (`/api/v1`)](#8-danh-mục-rest-api-apiv1)
- [9. Kiểm thử & CI/CD](#9-kiểm-thử--cicd)
- [10. Tài liệu tham khảo](#10-tài-liệu-tham-khảo)

---

## 1. Tính năng nổi bật

### Bán hàng, Tìm kiếm ưu tiên Gas & Giao nhận 1 bước
- **Phân quyền tinh gọn 2 vai trò (`ADMIN`, `MANAGER`)**: Chủ cửa hàng và Quản lý thao tác toàn bộ nghiệp vụ; người giao hàng được quản lý riêng trong danh bạ (`delivery_persons`), tích hợp trực tiếp tại trang **Người dùng** để gán đơn và tính lương mà không cần cấp tài khoản đăng nhập.
- **Lập đơn thông minh & Tìm kiếm chuyên Gas**:
  - Tự động ưu tiên sản phẩm **Gas 12kg / 45kg** lên đầu danh sách; khi gõ `"gas"` chỉ hiển thị bình gas, không lẫn bếp hay linh kiện.
  - Tự động áp **Giá thỏa thuận** riêng theo khách hàng (hoặc giá mặc định theo ngày hiệu lực), hỗ trợ **Đặt lại đơn gần nhất 1 chạm**.
  - **Gạo bán lẻ theo `kg` (mặc định 1 bao chuẩn `25 kg`)**: Chốt đơn giá trên `1 kg`, mặc định điền `25 kg` khi thêm vào đơn và cho phép chọn nhanh (`5 kg`, `10 kg`, `15 kg`, `25 kg`, `50 kg`) hoặc nhập tay số kg sớt lẻ bất kỳ; trừ kho chính xác theo `kg`.
- **Xác nhận đơn 1 bước & Tự tách đơn bổ sung**: Chốt đồng thời vỏ bình, tiền thu thực tế và lịch hẹn trả nợ (`due_date`) bằng bộ chọn ngày tiếng Việt Ant Design Pro. Khi tồn kho nhỏ hơn số đặt, hệ thống cho phép duyệt giảm kèm lý do và tự động tạo **Đơn bổ sung nháp** liên kết đơn gốc.

### Thanh toán VietQR động, Cấu hình ngân hàng trực tiếp & Webhook tự động
- **Quản lý tài khoản nhận chuyển khoản ngay trong Cài đặt (`/settings`)**: Hỗ trợ đổi trực tiếp 15 ngân hàng chuẩn NAPAS, số tài khoản, tên chủ tài khoản, kiểu hiển thị QR và xem trước hóa đơn ngay lập tức — mọi hóa đơn in (`K58`, `K80`, `A5`, `A4`) và hộp thoại Thanh toán QR tự đồng bộ theo cấu hình mới nhất.
- **Sinh mã VietQR động**: Gắn sẵn đúng số tiền cần thanh toán và nội dung mã đơn hàng; phân biệt rõ **Hóa đơn tạm tính** (đơn nháp) và **Hóa đơn bán hàng** (đơn đã hoàn thành).
- **Webhook chuẩn SePay / Casso** (`POST /api/v1/payments/vietqr/webhook`): Xác thực `X-Api-Key`, chuẩn hóa mã đơn, bỏ qua giao dịch chi ra (`transferType = "out"`), chống xử lý trùng theo `referenceCode`; khi khách chuyển khoản thành công, hệ thống tự động xác nhận hoàn thành đơn (hoặc ghi nhận thu nợ), trừ tồn kho và gửi thông báo thời gian thực (`PAYMENT_QR`).

### Quản lý Vỏ bình (12kg & 45kg), Tồn kho kép & Bếp – Linh kiện
- Tách bạch tồn **Bình đầy** và **Vỏ rỗng** theo từng hãng gas và quy cách (`12kg`, `45kg`), khóa xuất âm kho ở cả DB và ứng dụng.
- Đầy đủ nghiệp vụ vỏ ngay trong đơn: **Đổi vỏ**, **Mua vỏ**, **Mượn vỏ** (theo dõi công nợ vỏ & thu hồi từng phần) và **Thu mua vỏ dư** (tự động hạch toán khoản cửa hàng chi trả tiền mặt lại khi tiền vỏ vượt tổng đơn).
- **Danh mục Bếp & Linh kiện (`/stoves`)**: Quản lý 22+ mẫu bếp (Namilux, Rinnai, Sunhouse, Paloma, Sakura, Bluestar, bếp khò công nghiệp) kèm ánh xạ linh kiện riêng theo từng mẫu bếp và linh kiện dùng chung bán lẻ, hỗ trợ tải/nén ảnh sản phẩm trực tiếp.

### Bảng lương, Chấm công hàng ngày & Lịch nghỉ phép (`/payroll`)
- **Chấm công hàng ngày**: Chấm công cho từng nhân viên hoặc lưu tất cả 1 chạm (`Đủ công`, `Nửa ngày`, `Nghỉ`), nhập giờ tăng ca (`overtimeHours`), tự động làm mờ nhân viên đã đăng ký nghỉ phép.
- **Lịch nghỉ phép Ant Design Pro**: Bảng lịch 2 cột hiện đại (lịch tháng tiếng Việt + thanh tiến độ quỹ phép có lương & danh sách đăng ký); quy định tối đa **3 ngày nghỉ có lương/tháng** và **khóa trùng lịch ở mức CSDL** (unique partial index). Nhân viên nghỉ hôm nay được đẩy thông báo trực tiếp lên **Dashboard**.
- **Thưởng hiệu suất, Ứng lương & Thiếu quỹ**: Tự động liên kết đơn giao hoàn thành để tính thưởng Top 1/2/3, thưởng KPI và chuyên cần; kiểm soát ứng lương (`>= 7 ngày công`, tối đa `75%` lương đã làm); theo dõi thiếu quỹ/đền bù theo tháng và in phiếu lương cá nhân.
- **Ma trận phân quyền chặt chẽ**: `MANAGER` chấm công, đăng ký nghỉ, tạo đề xuất thưởng/phạt (`PENDING`); chỉ `ADMIN` mới được khởi tạo bảng lương tháng, chỉnh sửa lương cơ bản, duyệt đề xuất, duyệt chốt bảng lương và xuất CSV toàn đại lý.

### Giao diện Ant Design Pro v6 & Tối ưu Mobile không kéo ngang
- Xây dựng đồng bộ trên **Ant Design Pro v6 (`antd 6.7`)** kết hợp **Light / Dark Theme**, bộ nhận diện logo thương hiệu **Gia Huy Gas**, bộ chọn ngày tiếng Việt (`DatePicker` `DD/MM/YYYY`) thống nhất trên toàn bộ biểu mẫu và hộp thoại.
- **Desktop**: Sidebar thu gọn `64px` tự mở rộng mượt `236px` dạng overlay khi rê chuột hoặc focus bàn phím (không giật layout); Dashboard ưu tiên **Thao tác nhanh → KPI → Cảnh báo cần xử lý & Đơn gần đây → Biểu đồ Doanh thu**.
- **Mobile (`< 768px`)**: Thanh điều hướng nhanh dưới đáy (**Trang chủ · Đơn hàng · + Tạo đơn · Khách · Kho**), logo về Trang chủ trên Header, và **giao diện thẻ (Mobile Card List) không phải kéo ngang** cho toàn bộ bảng Kho hàng, Đơn hàng, Khách hàng, Sản phẩm, Lịch sử kho, Bảng lương và Trang chủ.

---

## 2. Luồng vận hành chính

```mermaid
flowchart TD
    A["Lập đơn mới<br/>(Ưu tiên Gas · Gạo mặc định 25kg/sớt lẻ · Giá thỏa thuận)"] --> B["Đơn NHÁP + Hóa đơn tạm tính<br/>(Kèm mã VietQR động)"]
    B -->|Chỉnh sửa| B
    B -->|Xóa đơn nháp| X["ĐÃ HỦY<br/>(Chỉ ADMIN tra cứu)"]
    B -->|Khách quét VietQR| Q["Webhook SePay / Ngân hàng<br/>(Tự động xác nhận + Thông báo)"]
    B -->|Xác nhận thủ công 1 bước| C{"Kiểm tồn kho<br/>& Xác nhận Vỏ / Tiền / Hẹn nợ"}
    Q --> D
    C -->|Thiếu tồn & duyệt giảm| S["Tự sinh Đơn bổ sung NHÁP<br/>(phần hàng còn thiếu)"]
    C -->|Đủ điều kiện| D["HOÀN THÀNH<br/>+ Hóa đơn bán hàng"]
    D --> E["Trừ bình đầy / kg gạo · Cộng vỏ rỗng<br/>Ghi doanh thu tiền hàng"]
    D -->|Khách mượn vỏ| V["Công nợ vỏ bình<br/>(Thu hồi tại hồ sơ khách)"]
    D -->|Thanh toán thiếu| N["Công nợ tiền & Lịch hẹn nợ<br/>(Thu nợ · Nhắc chuông tự động)"]
    D -->|Đơn giao tận nơi| P["Chốt ca Shipper · Hiệu suất<br/>& Tính thưởng Bảng lương tháng"]
```

---

## 3. Kiến trúc & Công nghệ

| Tầng | Công nghệ & Thư viện |
|---|---|
| **Frontend (`frontend/`)** | React 19, TypeScript strict, Vite 8, React Router 7, **Ant Design Pro v6 (`antd 6.7`, `@ant-design/icons`, `dayjs`)**, Tailwind CSS 3.4, Radix UI, Lucide Icons, Recharts |
| **Backend (`backend/`)** | Java 21, Spring Boot 3.5, Spring Security (JWT Access Token + Refresh Token xoay vòng), Spring Data JPA, Spring JDBC, Flyway (`V1`–`V11`), SpringDoc OpenAPI / Swagger UI |
| **Cơ sở dữ liệu** | PostgreSQL 16 (lưu `TIMESTAMPTZ` UTC, tính báo cáo & chấm công theo múi giờ `Asia/Ho_Chi_Minh`) |
| **Đóng gói & Triển khai** | Multi-stage Docker (`maven` + `eclipse-temurin:21-jre-alpine`, `node:22-alpine` + `nginx:1.27-alpine`), Docker Compose Full-Stack; Cloud Production trên **Vercel + Render + Neon PostgreSQL** |
| **Kiểm thử & CI/CD** | JUnit 5, Spring MockMvc, **Testcontainers PostgreSQL 16**, Vitest 5, Testing Library, `oxlint`, `tsc -b`, **GitHub Actions CI** |

---

## 4. Cấu trúc dự án

```text
Gia-Huy-Gas-Distributor/
├─ .github/workflows/ci.yml        # GitHub Actions CI: tự chạy test BE + FE khi push / PR
├─ .env.production.example         # Mẫu biến môi trường triển khai Production
├─ docker-compose.yml              # Chạy trọn bộ Full-Stack (PostgreSQL + Backend + Frontend Nginx)
├─ DESIGN_SYSTEM.md                # Tài liệu chuẩn hóa Design System
├─ backend/
│  ├─ Dockerfile                   # Multi-stage build Spring Boot JAR (Java 21 JRE Alpine, tối ưu RAM 512MB)
│  ├─ maven-settings.xml           # Google Cloud Maven Central Asia mirror (chống HTTP 429 khi build cloud)
│  ├─ pom.xml                      # Cấu hình Maven & phụ thuộc Spring Boot 3.5
│  └─ src/
│     ├─ main/java/com/giahuygas/  # Modules: auth, user, catalog (products/stoves), customer, order,
│     │                            # inventory, payment (VietQR), payroll, notification, report, setting, audit
│     ├─ main/resources/
│     │  ├─ application.yml        # Cấu hình DB, JWT, CORS, VietQR theo biến môi trường
│     │  └─ db/migration/          # Flyway SQL migrations (V1 → V11)
│     └─ test/java/com/giahuygas/  # Integration tests trên PostgreSQL 16 (Testcontainers)
├─ frontend/
│  ├─ Dockerfile                   # Multi-stage build Vite SPA → Nginx 1.27 Alpine
│  ├─ nginx.conf                   # Reverse proxy /api/ -> backend:8080 & SPA fallback
│  ├─ vercel.json                  # Cấu hình SPA rewrite & cache header cho Vercel
│  ├─ public/images/               # Logo thương hiệu Gia Huy Gas & ảnh sản phẩm
│  └─ src/
│     ├─ app/                      # Router, phân quyền route, AppLayout (Desktop Overlay + Mobile Bottom Nav)
│     ├─ features/                 # Modules: dashboard, orders, customers, products, stoves, catalog,
│     │                            # inventory, payroll (7 module con), reports, settings, users, audit, notifications
│     └─ shared/                   # httpClient, AntdThemeProvider, tokens.css, Input (AntD DatePicker), UI primitives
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

| Vai trò | Tài khoản | Mật khẩu mặc định | Phạm vi |
|---|---|---|---|
| **Chủ cửa hàng (`ADMIN`)** | `admin` | `Admin@123` | Toàn quyền hệ thống, duyệt bảng lương, cấu hình VietQR & Nhật ký |
| **Quản lý (`MANAGER`)** | `manager` | `Admin@123` | Bán hàng, giao nhận, kho, công nợ, chấm công, đề xuất thưởng/phạt, báo cáo |

---

## 6. Triển khai Cloud Production (0đ)

Hệ thống đang triển khai trực tuyến theo kiến trúc Cloud Free gồm 3 tầng độc lập (auto-deploy khi đẩy lên `main`):

1. **PostgreSQL 16 (Neon — Singapore)**: Tạo database `neondb`, kết nối SSL (`sslmode=require`), nạp `docker/seed-demo-realistic.sql` qua SQL Editor sau lần chạy đầu để Flyway tạo đủ bảng `V1`–`V11`.
2. **Backend Spring Boot (Render Web Service Docker — Singapore)**: Root Directory `backend`, dùng `backend/Dockerfile` (`-XX:MaxRAMPercentage=62.0`, lắng nghe biến `PORT` động) và `backend/maven-settings.xml`.
3. **Frontend React + Ant Design Pro (Vercel)**: Root Directory `frontend`, lệnh build `npm run build` (`tsc -b && vite build`), đặt `VITE_API_BASE_URL=https://giahuygas-api.onrender.com` và khai báo tên miền Frontend vào `CORS_ALLOWED_ORIGINS` trên Render.

---

## 7. Biến môi trường

| Biến | Mặc định (Local / Docker) | Mô tả |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://postgres:5432/gas_gia_huy` | Chuỗi kết nối PostgreSQL 16 (Production dùng Neon SSL) |
| `DB_USERNAME` / `DB_PASSWORD` | `gas_gia_huy` / `gas_gia_huy_dev_123` | Tài khoản CSDL |
| `DB_POOL_MAX` | `5` | Số kết nối HikariCP tối đa (tối ưu cho RAM 512MB) |
| `PORT` | `8080` | Cổng HTTP của Spring Boot (Render tự cấp động) |
| `JWT_SECRET` | *(32+ ký tự)* | Khóa ký JWT (bắt buộc đổi khi chạy production) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Danh sách origin cho phép gọi API (vd: `https://gasgiahuy.vercel.app`) |
| `VIETQR_WEBHOOK_API_KEY` | *(trống = đọc từ DB)* | Khóa bí mật xác thực Webhook SePay/Casso ở production |
| `VITE_API_BASE_URL` | `http://localhost:3000` | URL gốc API mà Frontend gọi (`/` khi dùng chung Nginx proxy) |
| `VITE_USE_MOCK` | `false` | Đặt `true` để chạy bản mock độc lập không cần Backend |

---

## 8. Danh mục REST API (`/api/v1`)

Chi tiết đầy đủ xem tại [docs/05-api/v1-endpoints.md](./docs/05-api/v1-endpoints.md) và Swagger UI tại `/swagger-ui.html`.

- **Xác thực & Tài khoản**: `/api/v1/auth/**`, `/api/v1/users/**`
- **Danh mục, Bếp & Linh kiện**: `/api/v1/warehouses`, `/api/v1/categories`, `/api/v1/brands`, `/api/v1/products/**`, `/api/v1/stoves/**`
- **Kho & Vỏ bình**: `/api/v1/inventory/**`, `/api/v1/customers/{id}/return-shells`
- **Khách hàng, Đơn hàng & Công nợ**: `/api/v1/customers/**`, `/api/v1/orders/**`, `/api/v1/debts/**`
- **Thanh toán VietQR & Webhook**: `/api/v1/payments/vietqr/settings`, `/api/v1/payments/vietqr/orders/{orderId}`, `/api/v1/payments/vietqr/orders/{orderId}/simulate`, `/api/v1/payments/vietqr/webhook`
- **Bảng lương, Chấm công & Nghỉ phép**: `/api/v1/payroll`, `/api/v1/payroll/today-leaves`, `/api/v1/payroll/attendance/**`, `/api/v1/payroll/adjustments/**`, `/api/v1/payroll/advances`, `/api/v1/payroll/shortages/**`, `/api/v1/payroll/initialize`, `/api/v1/payroll/approve-all`
- **Báo cáo, Thông báo, Cài đặt & Nhật ký**: `/api/v1/dashboard`, `/api/v1/reports/**`, `/api/v1/notifications/**`, `/api/v1/settings/**`, `/api/v1/delivery-persons/**`, `/api/v1/audit-logs`

---

## 9. Kiểm thử & CI/CD

- **Frontend (`frontend/`)**:
  ```bash
  npm run typecheck && npm run lint && npm run build
  ```
  - `tsc -b && vite build`: **0 lỗi**, `oxlint`: **0 lỗi**, kèm bộ unit & integration test (Vitest + Testing Library) kiểm chứng nghiệp vụ đơn hàng, công nợ, vỏ bình, phân quyền và hóa đơn.
- **Backend (`backend/`)**:
  ```bash
  ./mvnw test
  ```
  - **Integration tests chạy trên PostgreSQL 16 thật (Testcontainers + Flyway `V1`–`V11`)**: `AuthIntegrationTest`, `BusinessWorkflowIntegrationTest`, `PayrollAndVietQrIntegrationTest`, `GiaHuyGasApplicationTests`.
- **CI tự động**: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) tự động kiểm chứng cả Frontend & Backend trên mọi push/pull request.

---

## 10. Tài liệu tham khảo

- [Hệ thống thiết kế giao diện (Design System)](./DESIGN_SYSTEM.md)
- [Lược đồ CSDL & ERD (Flyway V1–V11)](./docs/04-database/README.md)
- [Đặc tả REST API `/api/v1`](./docs/05-api/v1-endpoints.md)
- [Kịch bản Demo & Q&A Bảo vệ đồ án](./docs/06-demo/DEMO_SCRIPT.md)
- [Tài liệu nghiệp vụ & Business Rules](./docs/01-nghiep-vu/Business%20rules)
