# Hệ Thống Quản Lý & Vận Hành Kinh Doanh Gas Gia Huy

![Java](https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker%20Compose-Full--Stack-2496ED?logo=docker&logoColor=white)

Ứng dụng web toàn diện phục vụ quản lý bán hàng, giao nhận, vỏ bình, tồn kho, công nợ và phân tích vận hành cho đại lý **Gas Gia Huy** (kinh doanh Gas dân dụng 12kg, Gas công nghiệp 45kg, Gạo và Nước uống tại Nha Trang — Khánh Hòa), triển khai theo chuẩn nghiệp vụ **Workflow v2**.

---

## Mục lục

- [1. Tính năng nổi bật](#1-tính-năng-nổi-bật)
- [2. Luồng vận hành chính (Workflow v2)](#2-luồng-vận-hành-chính-workflow-v2)
- [3. Kiến trúc & Công nghệ](#3-kiến-trúc--công-nghệ)
- [4. Cấu trúc dự án](#4-cấu-trúc-dự-án)
- [5. Cài đặt & Khởi chạy](#5-cài-đặt--khởi-chạy)
  - [Cách 1 (Khuyến nghị): Chạy Full-Stack bằng 1 lệnh Docker Compose](#cách-1-khuyến-nghị-chạy-full-stack-bằng-1-lệnh-docker-compose)
  - [Cách 2: Chạy chế độ phát triển (Dev Mode)](#cách-2-chạy-chế-độ-phát-triển-dev-mode)
  - [Nạp dữ liệu Demo thực tế & Tài khoản đăng nhập](#nạp-dữ-liệu-demo-thực-tế--tài-khoản-đăng-nhập)
- [6. Biến môi trường](#6-biến-môi-trường)
- [7. Danh mục REST API (`/api/v1`)](#7-danh-mục-rest-api-apiv1)
- [8. Kiểm thử & Đảm bảo chất lượng](#8-kiểm-thử--đảm-bảo-chất-lượng)
- [9. Tài liệu tham khảo](#9-tài-liệu-tham-khảo)

---

## 1. Tính năng nổi bật

### Bán hàng & Giao nhận 1 bước (Workflow v2)
- **Phân quyền tinh gọn 2 vai trò (`ADMIN`, `MANAGER`)**: Chủ cửa hàng và Quản lý thao tác toàn bộ nghiệp vụ; người giao hàng được quản lý như một danh bạ riêng (`delivery_persons`) để gán vào đơn giao tận nơi và không cần tài khoản đăng nhập.
- **Lập đơn thông minh**: Tự động áp **Giá thỏa thuận** riêng theo từng khách hàng (hoặc giá mặc định theo hiệu lực), hỗ trợ **Đặt lại đơn gần nhất 1 chạm**, xuất ngay **Hóa đơn tạm tính** (`YYYYMMDD-001`) để giao khách.
- **Xác nhận đơn 1 bước**: Chốt đồng thời tình trạng vỏ bình, tiền mặt thu thực tế (kèm nút gợi ý số tiền nhanh cho khách `LE`/`QUAN`) và hạn thanh toán nợ.
- **Xử lý thiếu hàng tự động**: Khi tồn kho thấp hơn số lượng đặt, quản lý có thể duyệt giao theo số tồn thực tế kèm lý do — hệ thống tự động tách phần thiếu thành **Đơn bổ sung nháp** liên kết đơn gốc.

### Quản lý Vỏ bình (12kg & 45kg) & Tồn kho kép
- Tách bạch tồn **Bình đầy** và **Vỏ rỗng** theo từng hãng gas và quy cách (`12kg`, `45kg`), ngăn xuất âm kho.
- Hỗ trợ đầy đủ nghiệp vụ vỏ ngay trong đơn: **Đổi vỏ**, **Mua thêm vỏ**, **Mượn vỏ** (theo dõi công nợ vỏ và thu hồi từng phần), và **Thu mua vỏ dư** theo 3 mức tình trạng (cùng hãng mới, cùng hãng cũ, khác hãng).
- Tự động hạch toán **khoản cửa hàng chi trả tiền mặt lại cho khách** khi tiền thu mua vỏ vượt tổng giá trị đơn hàng.

### Công nợ khách hàng & Cảnh báo chủ động
- Phân loại 3 nhóm khách: `VANG_LAI` (bắt buộc thanh toán đủ), `LE` và `QUAN` (hỗ trợ ghi nợ **Theo từng đơn** hoặc **Theo kỳ tháng** do `ADMIN` bật).
- Tự động theo dõi lịch sử trả nợ và **nâng ngưỡng đơn nợ đồng thời** sau mỗi 2 lần thanh toán đủ, đúng hạn liên tiếp.
- **Chuông thông báo thời gian thực**: Đồng bộ tự động các cảnh báo nợ quá hạn, nợ đến hạn hôm nay, nợ sắp đến hạn và hàng dưới mức tồn tối thiểu; tự dọn cảnh báo khi đã thu xong hoặc nhập thêm kho.
- **Huy hiệu cảnh báo trên Thanh Menu (Sidebar Badges)**: Hiển thị tức thời số đơn nháp hôm nay, số khách nợ quá hạn và số mặt hàng sắp hết ngay trên menu điều hướng.

### Báo cáo & Hỗ trợ quyết định vận hành
- **Báo cáo Doanh thu & Đối soát dòng tiền mặt**: Tách rõ *Doanh thu tiền hàng* (BR-17) với *Tiền bán vỏ*, *Tiền mặt thực thu*, *Chi thu mua vỏ trả khách* và *Dòng tiền mặt ròng*, kèm biểu đồ so sánh kỳ trước.
- **Bảng Chốt Giao Nhận Cuối Ngày theo Người Giao (Shipper Settlement)**: Tổng hợp theo từng shipper trong ngày số chuyến hoàn thành/chờ đối soát, **tiền mặt phải nộp két**, công nợ phát sinh, số vỏ 12kg/45kg thu về & mượn; hỗ trợ xem từng đơn, in bảng chốt ca và xuất CSV.
- **Báo cáo Hiệu suất Nhân viên Giao hàng (Shipper Performance)**: Tổng hợp tổng tiền đơn, tỷ trọng đóng góp (%), số ngày chạy đơn và sản lượng bình 12kg/45kg theo tháng/quý/cả năm kèm biểu đồ cột so sánh và bảng xếp hạng phục vụ đánh giá thưởng cuối năm.
- **Chăm sóc gọi lại khách sắp hết gas (Gas Refill Reminder)**: Tự phân tích lịch sử đơn hoàn thành của khách `LE`/`QUAN` để ước tính chu kỳ dùng gas, cảnh báo nhóm **Quá chu kỳ** / **Sắp hết trong 5 ngày**, hỗ trợ bấm gọi nhanh (`tel:`) và nút **`+ Tạo đơn`** điền sẵn thông tin khách.
- **Nhật ký thao tác (Audit Log)** & **Cài đặt hệ thống**: Lưu vết đầy đủ mọi hành động quan trọng (lọc theo module, hành động, người thao tác, thời gian) và cấu hình hồ sơ cửa hàng, khổ in hóa đơn (`K58`, `K80`, `A5`, `A4`), bảng giá vỏ 8 ô.

---

## 2. Luồng vận hành chính (Workflow v2)

```mermaid
flowchart TD
    A["Lập đơn mới<br/>(Tự áp giá thỏa thuận / Đặt lại đơn cũ)"] --> B["Đơn NHÁP + Hóa đơn tạm tính<br/>(YYYYMMDD-001)"]
    B -->|Chỉnh sửa| B
    B -->|Xóa đơn nháp| X["ĐÃ HỦY<br/>(Chỉ ADMIN tra cứu)"]
    B -->|Xác nhận 1 bước| C{"Kiểm tồn kho<br/>& Xác nhận Vỏ / Tiền"}
    C -->|Thiếu tồn & duyệt giảm| S["Tự sinh Đơn bổ sung NHÁP<br/>(phần hàng còn thiếu)"]
    C -->|Đủ điều kiện| D["HOÀN THÀNH<br/>+ Hóa đơn chính thức"]
    D --> E["Trừ bình đầy · Cộng vỏ rỗng<br/>Ghi doanh thu tiền hàng"]
    D -->|Khách mượn vỏ| V["Công nợ vỏ bình<br/>(Thu hồi tại hồ sơ khách)"]
    D -->|Thanh toán thiếu| N["Công nợ tiền<br/>(Thu nợ & nhắc hạn tự động)"]
    D -->|Đơn giao tận nơi| P["Bảng chốt giao nhận cuối ngày<br/>(Đối soát tiền két & vỏ theo Shipper)"]
```

---

## 3. Kiến trúc & Công nghệ

| Tầng | Công nghệ & Thư viện |
|---|---|
| **Frontend (`frontend/`)** | React 19, TypeScript strict, Vite 8, React Router 7, Tailwind CSS 3.4, Radix UI, Lucide Icons, Recharts |
| **Backend (`backend/`)** | Java 21, Spring Boot 3.5, Spring Security (JWT Access Token + Refresh Token xoay vòng), Spring Data JPA, Spring JDBC, Flyway (`V1`–`V5`), SpringDoc OpenAPI / Swagger UI |
| **Cơ sở dữ liệu** | PostgreSQL 16 (lưu `TIMESTAMPTZ` UTC, tính báo cáo theo múi giờ `Asia/Ho_Chi_Minh`) |
| **Đóng gói & Triển khai** | Multi-stage Docker (`maven` + `eclipse-temurin:21-jre-alpine`, `node:22-alpine` + `nginx:1.27-alpine`), Docker Compose Full-Stack |
| **Kiểm thử & Lint** | JUnit 5, Spring MockMvc, **Testcontainers PostgreSQL 16**, Vitest 5, Testing Library, `oxlint`, `tsc --noEmit` |

---

## 4. Cấu trúc dự án

```text
Gia-Huy-Gas-Distributor/
├─ docker-compose.yml              # Chạy trọn bộ Full-Stack (PostgreSQL + Backend + Frontend Nginx)
├─ backend/
│  ├─ Dockerfile                   # Multi-stage build Spring Boot JAR (Java 21 JRE Alpine)
│  ├─ pom.xml                      # Cấu hình Maven & phụ thuộc Spring Boot 3.5
│  └─ src/
│     ├─ main/java/com/giahuygas/  # Các module: auth, user, catalog, customer, order, debt,
│     │                            # inventory, notification, report, setting, audit, security
│     ├─ main/resources/
│     │  ├─ application.yml        # Cấu hình DB, JWT, CORS theo biến môi trường
│     │  └─ db/migration/          # Flyway SQL migrations (V1 → V5)
│     └─ test/java/com/giahuygas/  # Integration tests trên PostgreSQL 16 (Testcontainers)
├─ frontend/
│  ├─ Dockerfile                   # Multi-stage build Vite SPA → Nginx 1.27 Alpine
│  ├─ nginx.conf                   # Reverse proxy /api/ -> backend:8080 & SPA fallback
│  ├─ README.md                    # Tài liệu kỹ thuật riêng cho Frontend
│  └─ src/
│     ├─ app/                      # Router, phân quyền route, AppLayout, Sidebar Badges, NotificationPopover
│     ├─ features/                 # 18 module nghiệp vụ (orders, customers, reports, inventory, ...)
│     └─ shared/                   # httpClient, Design System tokens.css, UI components chuẩn hóa
├─ docker/
│  ├─ docker-compose.yml           # File Compose chỉ bật riêng PostgreSQL 16 (cho Dev Mode)
│  └─ seed-demo-realistic.sql      # Bộ dữ liệu vận hành thực tế (100 khách hàng, 24 sản phẩm, 65 đơn)
└─ docs/
   ├─ 01-nghiep-vu/                # Business rules, Phân quyền, Use case, Khảo sát
   ├─ 02-so-do/                    # Sơ đồ Mermaid (Use case, Activity, Kiến trúc)
   ├─ 04-database/                 # Tài liệu lược đồ DB & schema tham chiếu
   ├─ 05-api/                      # Đặc tả API (/api/v1 & Auth)
   └─ 06-demo/DEMO_SCRIPT.md       # Kịch bản thuyết trình & kiểm thử demo 10 phút
```

---

## 5. Cài đặt & Khởi chạy

### Yêu cầu môi trường
- **Chạy bằng Docker (Cách 1)**: Chỉ cần cài **Docker Desktop** (hỗ trợ `docker compose`).
- **Chạy phát triển cục bộ (Cách 2)**: Docker Desktop (cho PostgreSQL), **Java 21 (JDK 21)** và **Node.js >= 22**.

---

### Cách 1 (Khuyến nghị): Chạy Full-Stack bằng 1 lệnh Docker Compose

Khởi chạy đồng thời **PostgreSQL 16 + Backend Spring Boot + Frontend Nginx** (tự chạy Flyway `V1`–`V5` và chuyển tiếp `/api/` qua Nginx):

```powershell
# Nếu trước đó đã bật riêng docker/docker-compose.yml thì dừng trước để tránh trùng container postgres
docker compose -f docker/docker-compose.yml down

# Build và khởi chạy toàn bộ hệ thống
docker compose up -d --build
```

Kiểm tra trạng thái các dịch vụ:

```powershell
docker compose ps
```

Sau khi các container ở trạng thái `healthy`:
- **Ứng dụng Web**: `http://localhost:3000`
- **Backend API & Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **Health Check**: `http://localhost:8080/api/v1/health`

Dừng hệ thống (vẫn giữ nguyên dữ liệu PostgreSQL trong volume `gas_gia_huy_postgres_data`):

```powershell
docker compose down
```

---

### Cách 2: Chạy chế độ phát triển (Dev Mode)

#### Bước 1: Khởi chạy PostgreSQL 16 (cổng `5433`)
```powershell
docker compose -f docker/docker-compose.yml up -d
```

#### Bước 2: Chạy Backend Spring Boot (cổng `8080`)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

#### Bước 3: Chạy Frontend Vite (cổng `5173`)
Đảm bảo file `frontend/.env` cấu hình kết nối live tới Backend:
```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8080
VITE_ENFORCE_ROUTE_GUARD=true
```

Sau đó cài gói và khởi chạy:
```powershell
cd frontend
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

---

### Nạp dữ liệu Demo thực tế & Tài khoản đăng nhập

Repository đi kèm bộ dữ liệu thực tế cho khu vực **Nha Trang — Khánh Hòa** tại [docker/seed-demo-realistic.sql](docker/seed-demo-realistic.sql) gồm **100 khách hàng** (`LE`, `QUAN`, `VANG_LAI`), **24 sản phẩm** (Gas 12kg/45kg các hãng Petrolimex, Saigon Petro, PetroVietnam, Elf Gas, Totalgaz; Gạo ST25, Nàng Thơm; Nước Vĩnh Hảo, LaVie, Ion Life), **4 người giao hàng**, **65 đơn hàng**, công nợ quá hạn/sắp đến hạn, vỏ mượn và nhật ký hoạt động.

> **Lưu ý trên Windows PowerShell**: Luôn dùng `docker cp` + `PGCLIENTENCODING=UTF8` để bảo toàn tuyệt đối tiếng Việt có dấu (tránh pipe trực tiếp qua PowerShell).

```powershell
docker cp docker\seed-demo-realistic.sql gas-gia-huy-postgres:/tmp/seed-demo-realistic.sql
docker exec -e PGCLIENTENCODING=UTF8 gas-gia-huy-postgres psql -v ON_ERROR_STOP=1 -U gas_gia_huy -d gas_gia_huy -f /tmp/seed-demo-realistic.sql
```

**Tài khoản đăng nhập sau khi nạp dữ liệu Demo:**

| Vai trò | Tên đăng nhập | Mật khẩu | Phạm vi truy cập |
|---|---|---|---|
| **Chủ cửa hàng (`ADMIN`)** | `admin` | `Admin@123` | Toàn bộ hệ thống, bao gồm đơn đã hủy, cài đặt giá vỏ/cửa hàng, bật nợ theo kỳ, nhật ký thao tác |
| **Quản lý (`MANAGER`)** | `manager` | `Admin@123` | Lập & xác nhận đơn, khách hàng, công nợ, vỏ bình, kho, sản phẩm, báo cáo, người giao hàng |

---

## 6. Biến môi trường

| Thành phần | Biến | Giá trị mặc định (Dev / Docker) | Mô tả |
|---|---|---|---|
| **Backend** | `DB_URL` | `jdbc:postgresql://localhost:5433/gas_gia_huy` | Chuỗi JDBC tới PostgreSQL (`postgres:5432` trong Docker) |
| **Backend** | `DB_USERNAME` / `DB_PASSWORD` | `gas_gia_huy` / `gas_gia_huy_dev_123` | Tài khoản kết nối PostgreSQL |
| **Backend** | `JWT_SECRET` | *(dev secret)* | Khóa ký JWT (>= 32 ký tự ngẫu nhiên khi chạy production) |
| **Backend** | `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000,http://localhost` | Danh sách origin frontend được phép gọi API |
| **Frontend** | `VITE_USE_MOCK` | `false` *(bắt buộc `false` khi build production)* | `false`: gọi Backend thật; `true`: dùng mock adapter khi test |
| **Frontend** | `VITE_API_BASE_URL` | `http://localhost:8080` *(Dev)* / `http://localhost:3000` *(Docker)* | URL gốc API backend (hoặc origin Nginx reverse proxy) |
| **Frontend** | `VITE_ENFORCE_ROUTE_GUARD` | `true` | Bật chặn route phía giao diện theo phiên & vai trò |

---

## 7. Danh mục REST API (`/api/v1`)

Toàn bộ API tuân theo định dạng chuẩn `{ "success", "data" | "error", "message", "timestamp" }`. Xem chi tiết tương tác trực tiếp tại **Swagger UI** (`http://localhost:8080/swagger-ui.html`) hoặc [docs/05-api/v1-endpoints.md](docs/05-api/v1-endpoints.md).

| Nhóm API | Đường dẫn gốc | Chức năng chính |
|---|---|---|
| **Xác thực** | `/api/v1/auth/*` | Đăng nhập, xoay vòng refresh token, đăng xuất, đổi mật khẩu, `/me` |
| **Người dùng & Shipper** | `/api/v1/users/*`, `/api/v1/delivery-persons/*` | Quản lý tài khoản `ADMIN`/`MANAGER` và danh bạ người giao hàng |
| **Danh mục & Sản phẩm** | `/api/v1/brands`, `/api/v1/categories`, `/api/v1/products` | Quản lý Thương hiệu & Loại hàng, sản phẩm và lịch sử giá mặc định |
| **Khách hàng** | `/api/v1/customers/*` | Hồ sơ khách, trạng thái hoạt động, giá thỏa thuận, chế độ nợ theo kỳ |
| **Đơn hàng & Hóa đơn** | `/api/v1/orders/*`, `/api/v1/invoices/*` | Tạo/sửa/hủy đơn nháp, hóa đơn tạm tính, xác nhận 1 bước, trả vỏ mượn |
| **Kho & Vỏ bình** | `/api/v1/inventory/*`, `/api/v1/shells/*` | Nhập kho, điều chỉnh tồn, lịch sử xuất nhập, tổng hợp công nợ vỏ |
| **Công nợ & Thu tiền** | `/api/v1/debts/*` | Danh sách khoản phải thu, lọc quá hạn, ghi nhận thanh toán tiền mặt |
| **Thông báo** | `/api/v1/notifications/*` | Tự đồng bộ & đánh dấu đã đọc cảnh báo nợ đến hạn / tồn kho thấp |
| **Tổng quan & Báo cáo** | `/api/v1/dashboard`, `/api/v1/reports/*` | Doanh thu & dòng tiền, Kho, Công nợ, **Chốt giao nhận (`shipper-settlement`)**, **Hiệu suất nhân viên (`shipper-performance`)**, **Gọi lại gas (`refill-reminders`)** |
| **Cài đặt & Nhật ký** | `/api/v1/settings/*`, `/api/v1/audit-logs` | Hồ sơ cửa hàng, bảng giá vỏ 8 ô, nhật ký hệ thống (chỉ `ADMIN`) |

---

## 8. Kiểm thử & Đảm bảo chất lượng

### Backend (Spring Boot + PostgreSQL 16 Testcontainers)
Yêu cầu Docker Desktop đang chạy để Testcontainers khởi tạo PostgreSQL 16 thật và chạy Flyway `V1`–`V5`:

```powershell
cd backend
.\mvnw.cmd test
```
> Bao gồm **27 test tích hợp** (`AuthIntegrationTest`, `BusinessWorkflowIntegrationTest`, `GiaHuyGasApplicationTests`) kiểm chứng đầy đủ RBAC, giá thỏa thuận, chặn nợ khách vãng lai, tách đơn bổ sung thiếu hàng, chi tiền thu mua vỏ, mượn/trả vỏ, nâng ngưỡng nợ đúng hạn, đối soát shipper, nhắc chu kỳ gas và đồng bộ thông báo.

### Frontend (TypeScript, Oxlint, Build & Vitest)
```powershell
cd frontend
npm run typecheck    # Kiểm tra kiểu TypeScript strict
npm run lint         # Kiểm tra mã nguồn với oxlint
npm run build        # Build production bundle
npm test             # Chạy trọn bộ 36 file / 352 unit & component tests (Vitest)
```

---

## 9. Tài liệu tham khảo

- **Quy tắc nghiệp vụ (Workflow v2)**: [docs/01-nghiep-vu/Business rules](docs/01-nghiep-vu/Business%20rules)
- **Ma trận phân quyền**: [docs/01-nghiep-vu/Phan quyen](docs/01-nghiep-vu/Phan%20quyen)
- **Kịch bản Demo & Thuyết trình**: [docs/06-demo/DEMO_SCRIPT.md](docs/06-demo/DEMO_SCRIPT.md)
- **Thiết kế Cơ sở dữ liệu (V1–V5)**: [docs/04-database/README.md](docs/04-database/README.md)
- **Đặc tả REST API**: [docs/05-api/v1-endpoints.md](docs/05-api/v1-endpoints.md) · [docs/05-api/auth-api.md](docs/05-api/auth-api.md)
- **Hướng dẫn Frontend chi tiết**: [frontend/README.md](frontend/README.md)
