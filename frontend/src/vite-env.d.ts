/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Gốc URL backend, ví dụ http://localhost:8080 (không có dấu / ở cuối). */
  readonly VITE_API_BASE_URL?: string
  /** `true`: dùng mock adapter. `false`: gọi API thật, API chưa có sẽ báo lỗi rõ ràng. */
  readonly VITE_USE_MOCK?: string
  /** `true`: bật route guard (chuyển về /login, kiểm tra vai trò). Mặc định `false` ở B0. */
  readonly VITE_ENFORCE_ROUTE_GUARD?: string
  /** `true`: ẩn nút giả lập chuyển khoản Demo trong hộp thoại VietQR khi chạy Production. */
  readonly VITE_HIDE_VIETQR_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
