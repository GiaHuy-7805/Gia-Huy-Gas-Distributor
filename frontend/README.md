# Gia Huy Gas Web (Frontend)

Frontend SPA cho hệ thống quản lý bán hàng và vận hành đại lý **Gas Gia Huy** (Workflow v2).

## Công nghệ

- React 19 + TypeScript strict + Vite
- React Router (`react-router-dom` 7), khai báo route tập trung và lazy loading theo trang
- Tailwind CSS 3.4 (cấu hình duy nhất tại `tailwind.config.js`), Radix UI primitives, `lucide-react`, `recharts`
- Kiểm thử: Vitest + Testing Library · Lint: `oxlint`

## Cài đặt và chạy

```bash
npm install
cp .env.example .env.local   # chỉnh nếu cần
npm run dev                  # http://localhost:5173
```

```bash
npm run typecheck   # kiểm tra TypeScript (tsconfig.app.json)
npm run lint        # oxlint
npm run build       # tsc -b && vite build (production yêu cầu VITE_USE_MOCK=false)
npm test            # Vitest
```

## Biến môi trường

Mọi biến đọc tập trung qua `src/shared/config/env.ts`. Không đặt secret vào `VITE_*` (lộ ra trình duyệt).

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_USE_MOCK` | dev/test: `true`; **production: bắt buộc `false`** | `true`: mock adapter (dữ liệu trong bộ nhớ). `false`: gọi API thật; module chưa có API backend báo `NOT_IMPLEMENTED`. |
| `VITE_API_BASE_URL` | dev + Mock: `http://localhost:8080`; **Live: bắt buộc** | Gốc URL backend (`http`/`https`, không có `/` cuối). CORS backend dev cho phép `http://localhost:5173`. |
| `VITE_ENFORCE_ROUTE_GUARD` | `true` | Bật route guard (chuyển `/login`, chặn theo vai trò). Chỉ cải thiện UX; **backend mới là nơi kiểm tra quyền thật**. |

## Cấu trúc thư mục

```text
src/
├─ main.tsx              entry
├─ app/                  App, providers, router, routes.ts (MODULE_ROUTES), navigation, AppLayout
├─ features/             auth, dashboard, orders, customers, products, catalog, inventory,
│                        cylinders, debts, invoices, reports, users, audit, settings,
│                        notifications, profile, errors, design-system
└─ shared/
   ├─ api/               httpClient (/api/v1 envelope + ApiError), errors, serviceAdapter (mock/live)
   ├─ components/        form, dialog, trang 403/404/lỗi, ToastHost...
   ├─ config/            env, paths (ROUTE_PATHS), seedData
   ├─ hooks/, utils/     hook và tiện ích dùng chung (giờ Việt Nam, formatVnd)
   ├─ styles/            tokens.css (Design System), base.css, index.css
   └─ ui/                Button, Card, Dialog, Table, Tabs, Toast...
```

## Hợp đồng API (`/api/v1`)

`src/shared/api/httpClient.ts` làm việc theo chuẩn Backend tại `docs/05-api/auth-api.md`:

- Thành công: `{ "success": true, "data": ..., "message": "...", "timestamp": "..." }`
- Lỗi: `{ "success": false, "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] }, "timestamp": "..." }`
- Auth Live gọi `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/logout`, `/api/v1/auth/me`, `/api/v1/auth/change-password`.

## Route và phân quyền (Workflow v2)

- Chỉ có **2 vai trò đăng nhập**: `ADMIN` và `MANAGER`. Các vai trò cũ (`STAFF`, `SHIPPER`) bị từ chối với `ROLE_NOT_SUPPORTED`.
- Menu và quyền truy cập trang khai báo duy nhất tại `src/app/routes.ts` (`MODULE_ROUTES`):
  - Chung `ADMIN` & `MANAGER`: `/dashboard`, `/orders`, `/customers`, `/products`, `/catalog`, `/inventory`, `/reports`, `/users` (cần `USER_READ`).
  - Chỉ `ADMIN`: `/audit-log`, `/settings`.
  - Đường dẫn cũ đã gộp tự chuyển hướng: `/orders/new` → `/orders?create=1`, `/invoices` → `/orders`, `/debts` → `/customers?tab=debts`, `/containers` → `/customers?tab=containers`.
- Quy tắc nghiệp vụ đầy đủ xem tại `../docs/01-nghiep-vu/Business rules`.
