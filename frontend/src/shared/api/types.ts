/** Khuôn response thành công của backend: `{ success: true, data, message, timestamp }` (xem docs/05-api/auth-api.md). */
export interface ApiSuccessEnvelope<T> {
  success: true
  data: T
  message: string
  timestamp?: string
}

/** Chi tiết một lỗi nhập liệu theo trường từ backend (`error.details`). */
export interface ApiErrorDetail {
  field: string
  message: string
}

/** Nội dung lỗi chuẩn từ backend (`ApiErrorResponse.ErrorBody`). */
export interface ApiErrorBody {
  code: string
  message: string
  details?: readonly ApiErrorDetail[]
}

/** Khuôn response lỗi của backend: `{ success: false, error: { code, message, details }, timestamp }`. */
export interface ApiErrorEnvelope {
  success: false
  error: ApiErrorBody
  timestamp?: string
}

/** Khuôn response chung của backend (thành công hoặc lỗi). */
export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope

/** Lỗi xác thực đã chuẩn hóa cho UI: map tên trường → thông báo. */
export type FieldErrors = Record<string, string>


/** Kết quả phân trang dùng chung cho các service frontend. */
export interface Page<T> {
  items: readonly T[]
  total: number
  page: number
  pageSize: number
}

/** Tên đồng nghĩa được dùng ở các module cũ cho cùng cấu trúc phân trang. */
export type PageResult<T> = Page<T>
