# Hệ thống quản lý bán hàng và vận hành đại lý Gas Gia Huy

Frontend cho hệ thống quản lý bán hàng và vận hành đại lý Gas Gia Huy.

## Công nghệ

- React 19 + TypeScript strict + Vite
- React Router (`react-router-dom` 7), route khai báo tập trung, tải trang theo yêu cầu
- Tailwind CSS 3.4, Radix UI primitives theo hướng shadcn/ui, lucide-react
- Kiểm thử: Vitest + Testing Library

## Cài đặt và chạy

```bash
npm install
cp .env.example .env.local   # chỉnh nếu cần
npm run dev                  # http://localhost:5173
```

```bash
npm run typecheck   # kiểm tra TypeScript
npm run lint        # oxlint
npm run build       # tsc -b + build production vào dist/ (cần cấu hình Live, xem bên dưới)
npm test            # Vitest
```

## Biến môi trường

Mọi biến đọc qua `src/shared/config/env.ts`. Mẫu an toàn nằm ở `.env.example`. Không đặt secret vào `VITE_*` (lộ ra trình duyệt).

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_USE_MOCK` | dev/test: `true`; **production: bắt buộc khai báo `false`** | `true`: mock adapter (dữ liệu demo). `false`: gọi API thật; API chưa có báo lỗi `NOT_IMPLEMENTED`, không trả dữ liệu giả. Chỉ nhận `true`/`false`. |
| `VITE_API_BASE_URL` | dev + Mock: `http://localhost:8080`; **Live: bắt buộc** | Gốc URL backend (`http`/`https`, bỏ `/` cuối). CORS backend hiện chỉ cho phép `http://localhost:5173`. |
| `VITE_ENFORCE_ROUTE_GUARD` | `true` | `true`: route guard (về `/login`, chặn theo vai trò). Chỉ cải thiện trải nghiệm; **backend mới là nơi kiểm tra quyền thật**. |

### Mock và Live

- **Demo cục bộ:** `VITE_USE_MOCK=true` (hoặc bỏ trống khi `npm run dev`). Giao diện có nhãn "Dữ liệu demo".
- **Live:** `VITE_USE_MOCK=false` và `VITE_API_BASE_URL=https://...`. Thiếu hoặc sai URL thì hiện màn hình lỗi cấu hình, **không** quay về Mock.
- **Production:** build không có `VITE_USE_MOCK=false` (hoặc đặt `true`) sẽ mở ra màn hình "Cấu hình ứng dụng chưa đúng" thay cho ứng dụng; không dữ liệu demo nào được hiển thị. Vì vậy `npm run build` + `npm run preview` không chạy được Mock; muốn demo hãy dùng `npm run dev`.
- Hai chế độ tách biệt: khóa lưu phiên đăng nhập khác nhau (`...refreshToken.mock` / `...refreshToken.live`).

## Cấu trúc

```
src/
├─ main.tsx              entry
├─ app/                  App, providers, router, route catalog, layout
│  ├─ providers.tsx      mọi provider toàn cục (Theme, Toast, Auth, thông báo nghiệp vụ) + màn hình lỗi cấu hình
│  ├─ routes.ts          MODULE_ROUTES: tên, vai trò, mã WF/UC của mọi trang (nguồn duy nhất cho menu/guard)
│  ├─ navigation.ts      menu, breadcrumb dựng từ MODULE_ROUTES
│  ├─ router.tsx         khai báo route, lazy loading
│  └─ layouts/           AppLayout (khung chính: sidebar, header, breadcrumb)
├─ features/             auth, dashboard, orders, deliveries, customers, products, catalog, inventory,
│                        cylinders, debts, invoices, reports, users, audit, settings, notifications,
│                        profile, errors, design-system
└─ shared/
   ├─ api/               httpClient (envelope + ApiError), errors, serviceAdapter (mock/live)
   ├─ components/        form, dialog, trang 403/404/lỗi, ToastHost...
   ├─ config/            env (đọc/kiểm tra biến môi trường), paths (ROUTE_PATHS)
   ├─ hooks/, utils/     hook và tiện ích dùng chung
   ├─ styles/            tokens.css (Design System), base.css
   └─ ui/                Button, Card, Dialog, Table, Toast...
```

Module mới: tạo `features/<tên>/` (pages, components, services, types) khi bắt đầu làm module đó; không tạo thư mục rỗng trước.

## Quy ước dữ liệu

- UI không gọi `fetch` trực tiếp. Mỗi feature có `services/xxxService.ts` khai báo interface và chọn adapter bằng `selectAdapter({ mock, live })`.
- Dữ liệu mock đặt trong `features/<tên>/mocks/`, phải phản ánh đúng nghiệp vụ và được đánh dấu là demo trên giao diện.
- Adapter chưa có thì dùng `createUnavailableAdapter`: lời gọi bị từ chối với `NOT_IMPLEMENTED`.
- Tiền là VND số nguyên; frontend chỉ hiển thị bằng `formatVnd`, backend tính tiền.
- Quyền thật do backend kiểm tra; route guard và ẩn menu chỉ để cải thiện trải nghiệm, không thay thế phân quyền ở backend.

## Route và phân quyền theo vai trò

Route khai báo ở `src/app/routes.ts` (vai trò, menu) và `src/app/router.tsx` (trang). Đường dẫn chuẩn ở `ROUTE_PATHS` (`src/shared/config/paths.ts`).

- `/customers/today` (Khách hàng hôm nay): ADMIN, MANAGER, STAFF; SHIPPER không vào được. Route tĩnh, khớp trước `/customers/:customerId`.
- Công khai: `/login`, `/design-system`, `/403`. Cần đăng nhập: `/change-password` và mọi trang còn lại.
- Danh sách vai trò từng trang xem `MODULE_ROUTES`.

## Giao diện và Tailwind

- Giá trị thiết kế (màu, chữ, bo góc, đổ bóng, z-index, dark mode) nằm ở `src/shared/styles/tokens.css`; Tailwind chỉ ánh xạ tên tiện ích sang biến đó. Muốn đổi giao diện, sửa tokens.
- Cấu hình Tailwind chuẩn duy nhất: `tailwind.config.js` (PostCSS đọc qua `postcss.config.js`).

## Thông báo (toast) và thông báo nghiệp vụ

| Thành phần | Vai trò |
|---|---|
| `ToastHost` (`shared/components`) | Toast tạm thời duy nhất của ứng dụng (Radix Toast, một viewport). Đặt một lần ở `AppProviders`. |
| `useToast()` | `notify({ title, description?, variant?, duration? })` với `success` / `error` / `info`. |
| `useNotify()` (`NotificationProvider`) | API cũ `notify({ title, variant: 'success' \| 'error' })`, chuyển tiếp sang `ToastHost`. |
| `useToastHost()` | API cũ `notify(tone, title, description)`, chuyển tiếp sang `ToastHost`; `toastHost` luôn `null`. |
| `features/notifications` (`NotificationsProvider`, `/notifications`) | Thông báo **nghiệp vụ** lưu trữ (nhắc nợ, tồn thấp), cần đăng nhập và quyền `NOTIFICATION_READ`. Không phải toast. |

Hook toast phải dùng bên trong `AppProviders`. Code mới nên dùng `useToast`.

## Đường dẫn và trạng thái

B0–B3 đã có trong source: SPA và router, đăng nhập/đổi mật khẩu/khôi phục phiên, App Layout, provider và các trang module (xem `src/app/routes.ts`). Dashboard (B4) chưa làm: `/dashboard` vẫn là trang giữ chỗ.

Backend chưa có API cho một số module: khi `VITE_USE_MOCK=false` các trang đó báo "chưa hỗ trợ" (`NOT_IMPLEMENTED`), không trả dữ liệu giả.

Ghi chú nghiệp vụ đã triển khai (chạy trên **mock**):

- Giao hàng `/deliveries` (UC-11, UC-12, UC-14, UC-25, BR-16): ADMIN/MANAGER/STAFF xem bảng đơn giao, lọc, phân công hoặc đổi người giao (STAFF chỉ phân công đơn chưa có người); SHIPPER chỉ thấy đơn của mình, ghi nhận thu tiền và xác nhận thu vỏ. Không có trạng thái giao hàng (BR-15).
- Sản phẩm `/products` (WF-06/07, UC-04): danh sách có tìm/lọc/sắp xếp/phân trang lưu trên URL, giá theo ngày hiệu lực kèm lịch sử (BR-25). STAFF chỉ xem, MANAGER thêm/sửa, ADMIN thêm đặt giá/mức tồn tối thiểu/xóa.
- Tạo đơn `/orders/new` (WF-09): luật vỏ V1–V4; tiền trên màn hình chỉ là preview, request gửi backend không chứa đơn giá/thành tiền. Ô "vai trò xem thử" chỉ xuất hiện khi chạy Mock.
