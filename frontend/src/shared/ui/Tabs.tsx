import { createContext, useContext, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from './utils'

export interface TabItem {
  id: string
  label: string
}

interface TabListProps {
  tabs: readonly TabItem[]
  value: string
  onValueChange: (id: string) => void
  label: string
  className?: string
}

/** Thanh tab theo mẫu WAI-ARIA: mũi tên trái/phải, Home, End để di chuyển. */
export function TabList({ tabs, value, onValueChange, label, className }: TabListProps) {
  const refs = useRef(new Map<string, HTMLButtonElement>())

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === value)
    const move = (next: number) => {
      event.preventDefault()
      const target = tabs[(next + tabs.length) % tabs.length]
      onValueChange(target.id)
      refs.current.get(target.id)?.focus()
    }
    if (event.key === 'ArrowRight') move(index + 1)
    else if (event.key === 'ArrowLeft') move(index - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(tabs.length - 1)
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border', className)}>
      {tabs.map((tab) => {
        const selected = tab.id === value
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) refs.current.set(tab.id, node)
              else refs.current.delete(tab.id)
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(tab.id)}
            className={cn(
              'shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors duration-fast focus-visible:rounded-t-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export function TabPanel({ id, value, children }: { id: string; value: string; children: ReactNode }) {
  if (id !== value) return null
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0} className="focus-visible:outline-none">
      {children}
    </div>
  )
}

interface TabsContextValue {
  value: string
  onValueChange: (value: string) => void
  baseId: string
}

const TabsContext = createContext<TabsContextValue | null>(null)

function useTabs(): TabsContextValue {
  const context = useContext(TabsContext)
  if (!context) throw new Error('Các thành phần Tabs phải nằm trong <Tabs>.')
  return context
}

export function Tabs({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: ReactNode }) {
  const baseId = useId()
  return <TabsContext.Provider value={{ value, onValueChange, baseId }}>{children}</TabsContext.Provider>
}

export function TabsList({ children, ...props }: { children: ReactNode; 'aria-label': string }) {
  // Mũi tên trái/phải, Home, End: chuyển focus rồi bấm tab đó.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const target = tabs[(next + tabs.length) % tabs.length]
    target?.focus()
    target?.click()
  }
  return (
    <div role="tablist" onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border" {...props}>
      {children}
    </div>
  )
}

export function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  const tabs = useTabs()
  const selected = tabs.value === value
  return (
    <button
      type="button"
      role="tab"
      id={`${tabs.baseId}-tab-${value}`}
      aria-selected={selected}
      aria-controls={`${tabs.baseId}-panel-${value}`}
      tabIndex={selected ? 0 : -1}
      onClick={() => tabs.onValueChange(value)}
      className={cn(
        'flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors duration-fast',
        selected ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

/** `forceMount`: giữ nội dung khi không được chọn (chỉ ẩn) để form đang sửa không mất dữ liệu. */
export function TabsContent({ value, forceMount, className, children }: { value: string; forceMount?: boolean; hidden?: boolean; className?: string; children: ReactNode }) {
  const tabs = useTabs()
  const selected = tabs.value === value
  return (
    <div role="tabpanel" id={`${tabs.baseId}-panel-${value}`} aria-labelledby={`${tabs.baseId}-tab-${value}`} hidden={!selected} className={cn('pt-4', className)}>
      {selected || forceMount ? children : null}
    </div>
  )
}
