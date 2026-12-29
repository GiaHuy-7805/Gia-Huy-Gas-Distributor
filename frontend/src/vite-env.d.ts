/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_USE_MOCK?: string
  readonly VITE_ENFORCE_ROUTE_GUARD?: string
  readonly VITE_HIDE_VIETQR_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
