import { Store, Truck } from 'lucide-react'
import { useId } from 'react'
import {
  Alert, Card, CardContent, CardDescription, CardHeader, CardTitle, cn, Label, Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '../../../shared/ui'
import { DELIVERY_MODE_LABELS } from '../lib/labels'
import type { Customer, DeliveryMode, Shipper } from '../types'

interface DeliverySectionProps {
  customer: Customer | null
  mode: DeliveryMode
  shipperId: string | null
  shippers: readonly Shipper[]
  missingShipper: boolean
  onMode: (mode: DeliveryMode) => void
  onShipper: (shipperId: string | null) => void
}

const OPTIONS: ReadonlyArray<{ mode: DeliveryMode; icon: typeof Store; hint: string }> = [
  { mode: 'PICKUP', icon: Store, hint: 'Khách nhận tại quầy, không cần người giao.' },
  { mode: 'DELIVERY', icon: Truck, hint: 'Bắt buộc chọn người giao đang làm việc.' },
]

export function DeliverySection({ customer, mode, shipperId, shippers, missingShipper, onMode, onShipper }: DeliverySectionProps) {
  const groupName = useId()
  const shipperFieldId = useId()

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>3. Giao nhận</CardTitle>
        <CardDescription>Giao hàng chỉ là thông tin người giao, không phải trạng thái của đơn.</CardDescription>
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

        {mode === 'DELIVERY' ? (
          <div className="space-y-2">
            <Label htmlFor={shipperFieldId}>Người giao <span className="text-destructive">*</span></Label>
            {shippers.length === 0 ? (
              <Alert variant="warning" title="Chưa có nhân viên giao hàng đang làm">
                Không thể lập đơn giao tận nơi. Nhờ ADMIN thêm hoặc mở lại nhân viên giao hàng, hoặc chuyển sang mua tại cửa hàng.
              </Alert>
            ) : (
              <Select value={shipperId ?? ''} onValueChange={(value) => onShipper(value || null)}>
                <SelectTrigger id={shipperFieldId} aria-invalid={missingShipper || undefined} aria-required="true" className={missingShipper ? 'border-destructive' : undefined}>
                  <SelectValue placeholder="Chọn người giao" />
                </SelectTrigger>
                <SelectContent>
                  {shippers.map((shipper) => (
                    <SelectItem key={shipper.id} value={shipper.id}>{shipper.fullName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {missingShipper && shippers.length > 0 ? <p role="alert" className="text-sm font-medium text-destructive">Đơn giao tận nơi phải chọn người giao.</p> : null}
            {customer?.address ? <p className="text-xs text-muted-foreground">Địa chỉ khách: {customer.address}</p> : null}
            <p className="text-xs text-muted-foreground">Chỉ liệt kê nhân viên giao hàng đang làm; người đã nghỉ không xuất hiện (BR-26).</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
