import { Loader2 } from 'lucide-react'

/** Hiển thị trong lúc tải chunk trang (lazy loading) hoặc khôi phục phiên đăng nhập. */
export function LoadingScreen({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-live="polite">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  )
}
