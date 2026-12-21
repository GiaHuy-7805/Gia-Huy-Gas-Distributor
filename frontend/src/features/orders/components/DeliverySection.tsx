import { Store, Truck } from 'lucide-react'
import { useId } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, cn, Input, Label } from '../../../shared/ui'
import { DELIVERY_MODE_LABELS } from '../lib/labels'
import type { Customer, DeliveryMode } from '../types'

interface DeliverySectionProps {
  customer: Customer | null
  mode: DeliveryMode
  note: string
  onMode: (mode: DeliveryMode) => void
  onNote: (note: string) => void
}

const OPTIONS: ReadonlyArray<{ mode: DeliveryMode; icon: typeof Store; hint: string }> = [
  { mode: 'PICKUP', icon: Store, hint: 'Khách nhận tại quầy.' },
  { mode: 'DELIVERY', icon: Truck, hint: 'Quản lý gán người giao ở Danh sách đơn sau khi tạo đơn.' },
]

/** Hình thức nhận hàng và ghi chú. KHÔNG chọn người giao ở đây: gán hoặc đổi người giao tại Danh sách đơn. */
export function DeliverySection({ customer, mode, note, onMode, onNote }: DeliverySectionProps) {
  const groupName = useId()
  const noteId = useId()
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>3. Nhận hàng và ghi chú</CardTitle>
        <CardDescription>Chọn tại quầy hay giao tận nơi. Người giao được gán sau, không gán ở bước tạo đơn.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <fieldset>
          <legend className="sr-only">Hình thức nhận hàng</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {OPTIONS.map(({ mode: option, icon: Icon, hint }) => {
              const checked = mode === option
              return (
                <label
                  key={option}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3 transition-colors duration-fast hover:bg-muted/60',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background',
                    checked && 'border-primary bg-primary/5 ring-1 ring-primary',
                  )}
                >
                  <input type="radio" name={groupName} value={option} checked={checked} onChange={() => onMode(option)} className="sr-only" />
                  <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', checked ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-semibold">{DELIVERY_MODE_LABELS[option]}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
        {mode === 'DELIVERY' && customer?.address ? <p className="text-xs text-muted-foreground">Địa chỉ khách: {customer.address}</p> : null}
        <div className="space-y-1.5">
          <Label htmlFor={noteId}>Ghi chú <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
          <Input id={noteId} value={note} maxLength={200} placeholder="Ví dụ: giao trước 10h" onChange={(event) => onNote(event.target.value)} />
        </div>
      </CardContent>
    </Card>
  )
}
