import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

/** Danh sách tác động hiển thị trong hộp thoại xác nhận hành động nguy hiểm. */
export function ImpactList({ title, items, tone = 'neutral' }: { title: string; items: readonly ReactNode[]; tone?: 'neutral' | 'danger' }) {
  return (
    <section aria-label={title} className={tone === 'danger' ? 'rounded-lg border border-destructive/30 bg-destructive/5 p-3' : 'rounded-lg border bg-muted/50 p-3'}>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
