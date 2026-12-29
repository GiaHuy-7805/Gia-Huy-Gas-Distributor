export interface ApiSuccessEnvelope<T> {
  success: true
  data: T
  message: string
  timestamp?: string
}

export interface ApiErrorDetail {
  field: string
  message: string
}

export interface ApiErrorBody {
  code: string
  message: string
  details?: readonly ApiErrorDetail[]
}

export interface ApiErrorEnvelope {
  success: false
  error: ApiErrorBody
  timestamp?: string
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope

export type FieldErrors = Record<string, string>

export interface Page<T> {
  items: readonly T[]
  total: number
  page: number
  pageSize: number
}

export type PageResult<T> = Page<T>
