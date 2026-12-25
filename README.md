# Hệ thống quản lý và vận hành kinh doanh Gas Gia Huy

Hệ thống quản lý bán hàng, vỏ bình, tồn kho, công nợ và báo cáo cho đại lý **Gas Gia Huy** (Workflow v2 — nhánh `rework/workflow-v2`).

## Kiến trúc & Công nghệ

- **Frontend (`frontend/`)**: React 19 + TypeScript strict + Vite + React Router 7 + Tailwind CSS 3.4 + Radix UI + Vitest.
- **Backend (`backend/`)**: Spring Boot 3.5 + Spring Security (JWT + Refresh Token xoay vòng) + JPA + Flyway + OpenAPI/Swagger UI.
- **Database (`docker/`)**: PostgreSQL 16 chạy qua Docker Compose (cổng host `5433`, database `gas_gia_huy`).

## Cấu trúc thư mục

```text
Gia-Huy-Gas-Distributor/
├─ backend/    Spring Boot REST API (/api/v1/*) & Flyway migrations (V1–V4)
├─ frontend/   Web SPA React + TypeScript
├─ docker/     PostgreSQL 16 Docker Compose
└─ docs/       Quy tắc nghiệp vụ, phân quyền, database và đặc tả API
```

## Vai trò & Luồng hoạt động chính (Workflow v2)

Chỉ có **2 vai trò đăng nhập** (`ADMIN`, `MANAGER`). Người giao hàng là danh bạ riêng (`delivery_persons`) để gán vào đơn giao tận nơi, không có tài khoản đăng nhập.

```mermaid
flowchart TD
  A[Tạo đơn] --> B[Đơn NHÁP + hóa đơn tạm tính YYYYMMDD-001]
  B -->|Sửa| B
  B -->|Xóa| H[ĐÃ HỦY - chỉ ADMIN thấy]
  B -->|Xác nhận 1 bước| C[Kiểm tồn, xác nhận vỏ, thu tiền mặt / hẹn nợ]
  C --> D[HOÀN THÀNH + hóa đơn chính thức]
  D --> E[Trừ kho, ghi vỏ mượn, ghi doanh thu tiền hàng]
  D -->|Còn thiếu tiền| F[Công nợ] --> G[Thu nợ tại trang Khách hàng]
```

- **Quy tắc nghiệp vụ chuẩn**: xem [docs/01-nghiep-vu/Business rules](docs/01-nghiep-vu/Business%20rules).
- **Ma trận phân quyền**: xem [docs/01-nghiep-vu/Phan quyen](docs/01-nghiep-vu/Phan%20quyen).
- **Cơ sở dữ liệu (V1–V4)**: xem [docs/04-database/README.md](docs/04-database/README.md).
- **Đặc tả API xác thực (`/api/v1`)**: xem [docs/05-api/auth-api.md](docs/05-api/auth-api.md).

## Trạng thái triển khai hiện tại

- **Backend**: Đã có đầy đủ schema DB (`V1`–`V4`), chuẩn REST `/api/v1`, chuẩn khuôn JSON `ApiResponse` / `ApiErrorResponse`, và cụm API Auth (`/api/v1/auth/*`, `/api/v1/health`). Các API bán hàng/kho/khách hàng/công nợ đang trong kế hoạch triển khai.
- **Frontend**: Đã có toàn bộ giao diện Workflow v2 chạy ở chế độ Mock (`VITE_USE_MOCK=true`) và đã đồng bộ hợp đồng HTTP `/api/v1` cho luồng Auth khi chạy Live (`VITE_USE_MOCK=false`).

## Cài đặt và chạy cục bộ

### 1. Khởi chạy PostgreSQL (Docker)

```bash
docker compose -f docker/docker-compose.yml up -d
```

### 2. Chạy Backend (cổng `8080`)

```bash
cd backend
./mvnw spring-boot:run   # Windows: .\mvnw.cmd spring-boot:run
```

Swagger UI: `http://localhost:8080/swagger-ui.html` · Health check: `http://localhost:8080/api/v1/health`.

### 3. Chạy Frontend (cổng `5173`)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Chi tiết biến môi trường, chế độ Mock/Live và lệnh kiểm thử xem tại [frontend/README.md](frontend/README.md).
