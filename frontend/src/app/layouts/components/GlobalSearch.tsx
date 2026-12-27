import { Package, ReceiptText, Search, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Input } from '../../../shared/ui'

const SCOPE_TARGETS = [
  { key: 'đơn hàng', label: 'Tìm đơn hàng', path: ROUTE_PATHS.orders, icon: ReceiptText },
  { key: 'khách hàng', label: 'Tìm khách hàng', path: ROUTE_PATHS.customers, icon: Users },
  { key: 'sản phẩm', label: 'Tìm sản phẩm', path: ROUTE_PATHS.products, icon: Package },
] as const

/**
 * Thanh tìm nhanh trên Header: nhập từ khóa và bấm Enter (hoặc chọn mục gợi ý)
 * để chuyển thẳng tới trang Đơn hàng / Khách hàng / Sản phẩm đã lọc sẵn theo từ khóa.
 */
export function GlobalSearch({ scopes }: { scopes: readonly string[] }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  const targets = SCOPE_TARGETS.filter((t) => scopes.includes(t.key))
  if (targets.length === 0) return null

  const placeholder = `Tìm kiếm ${scopes.join(', ')}...`
  const trimmed = query.trim()

  function jumpTo(path: string) {
    if (!trimmed) return
    setOpen(false)
    navigate(`${path}?q=${encodeURIComponent(trimmed)}`)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!trimmed) return
    const defaultTarget = targets[0]
    if (defaultTarget) jumpTo(defaultTarget.path)
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="relative w-full max-w-lg">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:left-3.5" aria-hidden="true" />
      <Input
        type="search"
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        placeholder={placeholder}
        aria-label="Tìm nhanh"
        className="h-9 rounded-full border-border/70 bg-card/85 pl-9 pr-3 text-xs shadow-xs backdrop-blur-sm sm:h-10 sm:pl-10 sm:text-sm dark:bg-white/[0.06] dark:hover:bg-white/[0.09]"
      />
      {open && trimmed.length > 0 ? (
        <div className="fixed inset-x-2.5 top-[3.75rem] z-popover overflow-hidden rounded-xl border border-border/80 bg-popover p-1.5 shadow-lg sm:absolute sm:inset-x-0 sm:top-full sm:mt-1.5">
          {targets.map((target) => {
            const Icon = target.icon
            return (
              <button
                key={target.path}
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault()
                  jumpTo(target.path)
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-popover-foreground transition-colors hover:bg-muted"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">
                  {target.label}: <strong className="font-semibold text-foreground">&ldquo;{trimmed}&rdquo;</strong>
                </span>
              </button>
            )
          })}
        </div>
      ) : null}
    </form>
  )
}
