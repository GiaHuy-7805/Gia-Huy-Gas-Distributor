import { FlaskConical } from 'lucide-react'
import { env } from '../config/env'

/** Báo rõ dữ liệu đang hiển thị là demo. Chỉ hiện khi `VITE_USE_MOCK=true`. */
export function DemoDataNotice({ children, scope }: { children?: string; scope?: string }) {
  if (!env.useMock) return null
  return (
    <div role="note" className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        <span className="font-semibold">Dữ liệu demo.</span>{' '}
        {children ?? (scope ? `${scope} đang hiển thị dữ liệu mẫu, không phải số liệu thật của cửa hàng.` : 'Số liệu trên trang này là dữ liệu mẫu, không phải số liệu thật của cửa hàng.')}
      </p>
    </div>
  )
}
