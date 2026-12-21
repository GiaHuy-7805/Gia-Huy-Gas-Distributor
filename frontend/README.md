# Gia Huy Gas Web

Frontend cho hệ thống quản lý bán hàng và vận hành đại lý Gas Gia Huy.

## Công nghệ

- React 19 + TypeScript strict + Vite
- React Router (`react-router-dom` 7), route khai báo tập trung, tải trang theo yêu cầu
- Tailwind CSS 3.4, Radix UI primitives theo hướng shadcn/ui, lucide-react

## Cài đặt và chạy

```bash
npm install
cp .env.example .env.local   # chỉnh nếu cần
npm run dev                  # http://localhost:5173
```

```bash
npm run typecheck   # kiểm tra TypeScript
npm run lint        # oxlint
npm run build       # build production vào dist/
npm test            # Vitest: logic V1–V4, giá, tồn, hạn mức
```

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` | Gốc URL backend. CORS backend hiện chỉ cho phép `http://localhost:5173`. |
| `VITE_USE_MOCK` | `true` | `true`: dùng mock adapter (dữ liệu demo). `false`: gọi API thật; API chưa có báo lỗi `NOT_IMPLEMENTED`, không trả dữ liệu giả. |
| `VITE_ENFORCE_ROUTE_GUARD` | `false` | `true`: bật route guard (về `/login`, chặn theo vai trò). Tắt ở B0 vì chưa có đăng nhập thật; B1 chuyển mặc định sang `true`. |

Không đặt secret vào `VITE_*` (lộ ra trình duyệt). Mọi biến đọc qua `src/shared/config/env.ts`.

## Cấu trúc

```
src/
├─ main.tsx              entry
├─ app/                  App, providers, router, route catalog, layout
│  ├─ routes.ts          MODULE_ROUTES: tên, vai trò, mã WF/UC của mọi trang (nguồn duy nhất cho menu/guard)
│  ├─ router.tsx         khai báo route, lazy loading
│  └─ layouts/PreviewLayout.tsx   khung điều hướng TẠM (sẽ thay bằng App Layout WF-02)
├─ features/
│  ├─ auth/              types, permissions (helper vai trò/quyền), AuthProvider, guard, services/
│  ├─ dashboard/         trang chủ (hiện là trang giữ chỗ)
│  ├─ deliveries/        Giao hàng /deliveries, /deliveries/:orderId: lib/ (tổng hợp, lọc, quyền), components/, pages/ (bảng quản lý + danh sách shipper), services/ (mock mô phỏng quyền + live), mocks/
│  ├─ products/          Sản phẩm /products, /products/new, /products/:productId: lib/ (lịch sử giá, query URL, form, quyền), components/, services/ (mock + live), mocks/
│  ├─ orders/            Tạo đơn /orders/new: lib/ (tính preview, V1–V4, giá), hooks/, components/, services/ (mock + live), mocks/
│  └─ design-system/     trang Design System
└─ shared/
   ├─ api/               httpClient (envelope + ApiError), errors, serviceAdapter (mock/live)
   ├─ components/        PlaceholderPage, trang 403/404/lỗi/loading
   ├─ config/            env, paths (ROUTE_PATHS)
   ├─ styles/            tokens.css, base.css
   ├─ ui/                Button, Card, Dialog, Table, StatusBadge...
   └─ utils/format.ts    formatVnd, formatDate, formatDateTime (giờ Việt Nam)
```

Module mới: tạo `features/<tên>/` (pages, components, services, types) khi bắt đầu làm module đó; không tạo thư mục rỗng trước.

## Quy ước dữ liệu

- UI không gọi `fetch` trực tiếp. Mỗi feature có `services/xxxService.ts` khai báo interface và chọn adapter bằng `selectAdapter({ mock, live })`.
- Dữ liệu mock đặt trong `features/<tên>/mocks/`, phải phản ánh đúng nghiệp vụ và được đánh dấu là demo trên giao diện.
- Adapter chưa có thì dùng `createUnavailableAdapter`: lời gọi bị từ chối với `NOT_IMPLEMENTED`.
- Tiền là VND số nguyên; frontend chỉ hiển thị bằng `formatVnd`, backend tính tiền.
- Quyền thật do backend kiểm tra; route guard và ẩn menu chỉ để cải thiện trải nghiệm.

## Đường dẫn hiện có

`/design-system` (công khai), `/login`, `/change-password` (trang giữ chỗ), `/dashboard` và các trang module giữ chỗ (xem `src/app/routes.ts`), `/403`, trang 404 cho đường dẫn không tồn tại.

## Trạng thái

- B0 (nền tảng SPA): hoàn thành. Chưa có đăng nhập thật và App Layout.
- Giao hàng `/deliveries` (UC-11, UC-12, UC-14, UC-25, BR-16): ADMIN/MANAGER/STAFF xem bảng đơn giao, lọc ngày/người giao/khách/mã đơn, phân công hoặc đổi người giao (STAFF chỉ phân công đơn chưa có người); SHIPPER chỉ thấy đơn của mình, ghi nhận thu tiền và xác nhận thu vỏ. Không có trạng thái giao hàng (BR-15). Chạy trên **mock** (mock mô phỏng backend chặn SHIPPER xem đơn người khác); với `VITE_USE_MOCK=false` báo "chưa hỗ trợ".
- Sản phẩm `/products` (WF-06/07, UC-04): danh sách có tìm/lọc/sắp xếp/phân trang lưu trên URL, thêm, sửa, giá theo ngày hiệu lực kèm lịch sử (BR-25), ngừng kinh doanh, xóa (chỉ khi chưa có giao dịch). Chạy trên **mock**; với `VITE_USE_MOCK=false` báo "chưa hỗ trợ". STAFF chỉ xem, MANAGER thêm/sửa, ADMIN thêm đặt giá/mức tồn tối thiểu/xóa.
- Tạo đơn `/orders/new` (WF-09): hoàn thành trên **mock**. Backend chưa có API đơn hàng; với `VITE_USE_MOCK=false` trang báo "chưa hỗ trợ", không trả dữ liệu giả.
  - Tiền trên màn hình chỉ là preview; request gửi backend không chứa đơn giá/thành tiền.
  - Chưa có đăng nhập thật nên trang cho chọn "vai trò xem thử" (chỉ khi mock) để thử luồng duyệt vượt hạn mức của ADMIN/MANAGER.
