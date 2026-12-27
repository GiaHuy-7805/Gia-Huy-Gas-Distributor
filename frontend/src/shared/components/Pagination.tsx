import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui'

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  /** Không truyền hàm đổi cỡ trang thì ẩn ô "Dòng/trang". */
  pageSizeOptions?: readonly number[]
  onPage?: (page: number) => void
  onPageChange?: (page: number) => void
  onPageSize?: (size: number) => void
  onPageSizeChange?: (size: number) => void
  /** Danh từ đi sau tổng số, ví dụ `hóa đơn`. */
  noun?: string
  unit?: string
}

/** Các số trang cần hiện: đầu, cuối, quanh trang hiện tại; chỗ cách quãng là `null` (dấu …). */
export function getPageWindow(page: number, pageCount: number): Array<number | null> {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1])
  const sorted = [...wanted].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b)
  const result: Array<number | null> = []
  sorted.forEach((n, index) => {
    const previous = sorted[index - 1]
    if (previous !== undefined && n - previous > 1) result.push(null)
    result.push(n)
  })
  return result
}

export function Pagination({
  page,
  pageSize,
  total,
  pageSizeOptions = [10, 20, 50],
  onPage,
  onPageChange,
  onPageSize,
  onPageSizeChange,
  noun,
  unit,
}: PaginationProps) {
  const goTo = (next: number) => (onPage ?? onPageChange)?.(next)
  const resize = onPageSize ?? onPageSizeChange
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const suffix = noun ?? unit ?? ''

  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-col gap-2.5 border-t border-border/75 bg-muted/20 px-3 py-2.5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3"
    >
      <div className="flex items-center justify-between gap-2 sm:contents">
        <p className="font-medium tabular-nums text-muted-foreground" aria-live="polite">
          <strong className="font-semibold text-foreground">{from}–{to}</strong> /{' '}
          <strong className="font-semibold text-foreground">{total}</strong>{' '}
          {suffix || 'bản ghi'}
        </p>

        {resize ? (
          <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:hidden">
            <span>Dòng</span>
            <Select value={String(pageSize)} onValueChange={(value) => resize(Number(value))}>
              <SelectTrigger className="h-8 w-[66px] rounded-xl text-xs" aria-label="Số dòng mỗi trang (di động)">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-end">
        {resize ? (
          <label className="hidden items-center gap-2 text-xs font-medium text-muted-foreground sm:flex">
            <span>Số dòng</span>
            <Select value={String(pageSize)} onValueChange={(value) => resize(Number(value))}>
              <SelectTrigger className="h-8 w-[72px] rounded-xl text-xs" aria-label="Số dòng mỗi trang">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page <= 1}
            onClick={() => goTo(page - 1)}
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          {getPageWindow(page, pageCount).map((entry, index) =>
            entry === null ? (
              <span key={`gap-${index}`} className="px-1 text-muted-foreground" aria-hidden="true">
                …
              </span>
            ) : (
              <Button
                key={entry}
                type="button"
                size="sm"
                variant={entry === page ? 'default' : 'outline'}
                className="h-8 min-w-8 px-2 tabular-nums"
                aria-current={entry === page ? 'page' : undefined}
                aria-label={`Trang ${entry}`}
                onClick={() => goTo(entry)}
              >
                {entry}
              </Button>
            ),
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page >= pageCount}
            onClick={() => goTo(page + 1)}
            aria-label="Trang sau"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  )
}
