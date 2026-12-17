/** Khuôn response chung của backend: `{ success, code, message, data }` (xem docs/05-api/auth-api.md). */
export interface ApiEnvelope<T> {
  success: boolean
  code: string
  message: string
  data: T
}

/** Lỗi xác thực từ backend: `data` là map tên trường → thông báo. */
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
