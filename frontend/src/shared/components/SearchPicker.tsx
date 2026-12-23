import { Loader2, Search } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn, Input } from '../ui'

interface SearchPickerProps<T> {
  label: string
  placeholder: string
  query: string
  onQueryChange: (query: string) => void
  results: readonly T[]
  loading?: boolean
  error?: string | null
  disabled?: boolean
  getKey: (item: T) => string
  renderItem: (item: T) => ReactNode
  onSelect: (item: T) => void
  isItemDisabled?: (item: T) => boolean
  emptyMessage: string
  /** Dòng ghi chú cuối danh sách, ví dụ "Đã ẩn 1 mặt hàng hết tồn". */
  footer?: ReactNode
  helperText?: string
  /** `id` của dòng lỗi nhập liệu đặt cạnh ô. */
  errorId?: string
}

/**
 * Ô tìm kiếm có danh sách gợi ý theo mẫu ARIA combobox/listbox:
 * ↑/↓ để di chuyển, Enter để chọn, Esc để đóng. Chọn xong ô giữ tiêu điểm để quét tiếp.
 */
export function SearchPicker<T>({
  label, placeholder, query, onQueryChange, results, loading = false, error = null, disabled = false,
  getKey, renderItem, onSelect, isItemDisabled, emptyMessage, footer, helperText, errorId,
}: SearchPickerProps<T>) {
  const baseId = useId()
  const listId = `${baseId}-list`
  const containerRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const optionId = (index: number) => `${baseId}-opt-${index}`
  const selectable = (item: T) => !isItemDisabled?.(item)

  const choose = (item: T) => {
    if (!selectable(item)) return
    onSelect(item)
    setOpen(false)
    setActiveIndex(0)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      if (results.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((index) => (index + step + results.length) % results.length)
    } else if (event.key === 'Enter' && open) {
      const item = results[activeIndex]
      if (item) {
        event.preventDefault()
        choose(item)
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  const showList = open && !disabled
  const activeId = showList && results[activeIndex] ? optionId(activeIndex) : undefined

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <label htmlFor={`${baseId}-input`} className="sr-only">{label}</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id={`${baseId}-input`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-describedby={[helperText ? `${baseId}-help` : null, errorId].filter(Boolean).join(' ') || undefined}
          aria-invalid={errorId ? true : undefined}
          autoComplete="off"
          className="pl-9 pr-9"
          placeholder={placeholder}
          value={query}
          disabled={disabled}
          onChange={(event) => {
            onQueryChange(event.target.value)
            setOpen(true)
            setActiveIndex(0)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {loading ? <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Đang tìm" /> : null}
      </div>
      {helperText ? <p id={`${baseId}-help`} className="mt-1.5 text-xs text-muted-foreground">{helperText}</p> : null}

      {showList ? (
        <div className="absolute left-0 right-0 top-full z-dropdown mt-1 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-md">
          <ul id={listId} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto p-1">
            {error ? (
              <li role="presentation" className="px-3 py-3 text-sm text-destructive">{error}</li>
            ) : results.length === 0 ? (
              <li role="presentation" className="px-3 py-3 text-sm text-muted-foreground">{loading ? 'Đang tìm…' : emptyMessage}</li>
            ) : (
              results.map((item, index) => {
                const disabledItem = !selectable(item)
                return (
                  <li
                    key={getKey(item)}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    aria-disabled={disabledItem || undefined}
                    // Giữ tiêu điểm ở ô nhập để không đóng danh sách trước khi nhận click.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(item)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      'cursor-pointer rounded-md px-3 py-2 text-sm',
                      index === activeIndex && 'bg-muted',
                      disabledItem && 'cursor-not-allowed opacity-50',
                    )}
                  >
                    {renderItem(item)}
                  </li>
                )
              })
            )}
          </ul>
          {footer ? <div className="border-t bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{footer}</div> : null}
        </div>
      ) : null}
    </div>
  )
}
