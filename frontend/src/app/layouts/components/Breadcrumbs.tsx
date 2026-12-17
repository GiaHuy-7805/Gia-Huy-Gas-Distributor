import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Breadcrumb } from '../../navigation'

/** Đường dẫn trang. Trên màn hình hẹp chỉ hiện mục cuối để nhường chỗ cho các nút. */
export function Breadcrumbs({ items }: { items: Breadcrumb[] }) {
  return (
    <nav aria-label="Đường dẫn trang" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-sm">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className={last ? 'flex min-w-0 items-center gap-1.5' : 'hidden items-center gap-1.5 sm:flex'}>
              {item.to && !last ? (
                <Link to={item.to} className="rounded-sm text-muted-foreground hover:text-foreground hover:underline">{item.label}</Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className={last ? 'truncate font-semibold text-foreground' : 'text-muted-foreground'}
                >
                  {item.label}
                </span>
              )}
              {last ? null : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
