import { Search } from 'lucide-react'
import { useId } from 'react'
import { Input } from '../../../shared/ui'

/**
 * Ô tìm nhanh: CHỈ LÀ GIAO DIỆN. Backend chưa có API tìm kiếm khách/đơn/sản phẩm nên ô bị khóa và nói rõ,
 * không giả vờ trả kết quả. Khi có API, bật ô này và nối vào dịch vụ tìm kiếm.
 */
export function GlobalSearch({ scopes }: { scopes: readonly string[] }) {
  const hintId = useId()
  const placeholder = scopes.length > 0 ? `Tìm nhanh ${scopes.join(', ')}...` : 'Tìm nhanh...'

  return (
    <div role="search" className="relative w-full max-w-sm" title="Tìm nhanh chưa khả dụng: chưa có API tìm kiếm">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        type="search"
        disabled
        placeholder={placeholder}
        aria-label="Tìm nhanh"
        aria-describedby={hintId}
        className="h-9 cursor-not-allowed pl-9"
      />
      <span id={hintId} className="sr-only">Chức năng tìm nhanh chưa khả dụng vì chưa có nguồn dữ liệu tìm kiếm.</span>
    </div>
  )
}
