import { Lock, Scissors, Trash2 } from 'lucide-react'
import { useId } from 'react'
import {
  Alert, Badge, Button, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { getDepositPerUnit } from '../lib/calculator'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { CONTAINER_SITUATIONS } from '../lib/situations'
import type { Role } from '../../auth/types'
import type {
  ContainerSituation, CustomerContainerCondition, DraftLine, LinePreview, OrderConfig, OrderIssue, OrderWarning,
} from '../types'
import { ContainerSituationPicker } from './ContainerSituationPicker'
import { QuantityStepper } from './QuantityStepper'

const CONDITION_LABELS: Record<CustomerContainerCondition, string> = {
  USABLE: 'Còn dùng được',
  DEFECTIVE: 'Hỏng, rỉ hoặc hết hạn kiểm định',
  NOT_BROUGHT: 'Có vỏ nhưng chưa mang theo',
}

interface OrderLineItemProps {
  line: DraftLine
  preview: LinePreview | undefined
  config: OrderConfig
  role: Role | null
  issues: readonly OrderIssue[]
  warnings: readonly OrderWarning[]
  onQuantity: (quantity: number) => void
  onSituation: (situation: ContainerSituation) => void
  onCondition: (condition: CustomerContainerCondition) => void
  onConvert: (to: 'V2' | 'V3') => void
  onNote: (note: string) => void
  onSplit: () => void
  onRemove: () => void
}

export function OrderLineItem({
  line, preview, config, role, issues, warnings,
  onQuantity, onSituation, onCondition, onConvert, onNote, onSplit, onRemove,
}: OrderLineItemProps) {
  const noteId = useId()
  const conditionId = useId()
  const { product } = line
  const depositPerUnit = getDepositPerUnit(product, config)
  const price = preview?.price
  const stockIssue = issues.find((issue) => issue.code === 'INSUFFICIENT_STOCK')
  const quantityIssue = issues.find((issue) => issue.code === 'INVALID_QUANTITY')
  const unaccepted = line.product.hasContainer && line.situation === 'V4' && line.customerContainer !== 'USABLE'

  return (
    <li className="rounded-xl border bg-card p-4 shadow-xs" aria-label={`Dòng hàng ${product.name}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-semibold leading-snug">{product.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {product.code} · {product.brand} · {PRODUCT_CATEGORY_LABELS[product.category]}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tồn: <strong className="text-foreground">{product.stockFull} {product.unit}</strong>
            {product.stockEmpty !== null ? <> · vỏ rỗng <strong className="text-foreground">{product.stockEmpty}</strong></> : null}
          </p>
        </div>

        <div className="basis-44">
          <p className="text-xs text-muted-foreground">Đơn giá tự áp dụng</p>
          <p className="flex items-center gap-1.5 font-bold tabular-nums">
            <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            {formatVnd(price?.unitPrice ?? product.defaultPrice)}
          </p>
          {price ? (
            <div className="mt-0.5 space-y-0.5">
              <Badge variant={price.source === 'NEGOTIATED' ? 'success' : 'secondary'}>
                {price.source === 'NEGOTIATED' ? 'Giá thỏa thuận' : 'Giá mặc định'}
              </Badge>
              {price.source === 'NEGOTIATED' ? (
                <p className="text-xs text-muted-foreground">
                  Hiệu lực {formatDate(`${price.validFrom}T00:00:00+07:00`)} – {price.validTo ? formatDate(`${price.validTo}T00:00:00+07:00`) : 'không giới hạn'}
                </p>
              ) : price.negotiatedSkipped ? (
                <p className="text-xs text-warning">
                  {price.negotiatedSkipped === 'EXPIRED' ? 'Giá thỏa thuận đã hết hạn' : 'Giá thỏa thuận chưa có hiệu lực'}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="basis-auto">
          <p className="mb-1 text-xs text-muted-foreground">Số lượng ({product.unit})</p>
          <QuantityStepper value={line.quantity} onChange={onQuantity} productName={product.name} invalid={Boolean(stockIssue || quantityIssue)} />
        </div>

        <div className="basis-32 text-right">
          <p className="text-xs text-muted-foreground">Thành tiền</p>
          <p className="text-lg font-extrabold tabular-nums">{formatVnd(preview?.goodsTotal ?? 0)}</p>
          {preview && preview.effect.deposit > 0 ? (
            <p className="text-xs text-success">+ cọc {formatVnd(preview.effect.deposit)}</p>
          ) : null}
        </div>

        <div className="flex gap-1">
          {line.quantity > 1 ? (
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={onSplit} aria-label={`Tách 1 ${product.unit} ${product.name} sang dòng mới để chọn tình huống khác`} title="Tách 1 bình sang dòng mới (tình huống khác)">
              <Scissors className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={onRemove} aria-label={`Xóa ${product.name} khỏi đơn`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {role !== null ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {role === 'STAFF'
            ? 'Giá do hệ thống tự áp dụng; nhân viên bán hàng không sửa được đơn giá.'
            : 'Giá do hệ thống tự áp dụng. Điều chỉnh đơn giá trên đơn (ADMIN/MANAGER) chưa hỗ trợ ở bước này.'}
        </p>
      ) : null}

      {stockIssue ? <p role="alert" className="mt-2 text-sm font-medium text-destructive">{stockIssue.message}</p> : null}
      {quantityIssue ? <p role="alert" className="mt-2 text-sm font-medium text-destructive">{quantityIssue.message}</p> : null}

      {product.hasContainer ? (
        <div className="mt-4 space-y-3 border-t pt-4">
          <ContainerSituationPicker
            value={line.situation}
            onChange={onSituation}
            quantity={line.quantity}
            depositPerUnit={depositPerUnit}
            productName={product.name}
          />

          {line.situation === 'V4' ? (
            <div className="space-y-2">
              <Label htmlFor={conditionId}>Tình trạng vỏ khách mang đến</Label>
              <Select value={line.customerContainer} onValueChange={(value) => onCondition(value as CustomerContainerCondition)}>
                <SelectTrigger id={conditionId}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(CONDITION_LABELS) as CustomerContainerCondition[]).map((code) => (
                    <SelectItem key={code} value={code}>{CONDITION_LABELS[code]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Thương hiệu vỏ không phân biệt. Quy định kiểm định cần đối chiếu theo văn bản hiện hành.</p>
            </div>
          ) : null}

          {unaccepted ? (
            <Alert variant="warning" title={line.customerContainer === 'DEFECTIVE' ? 'Không nhận vỏ hỏng' : 'Khách chưa mang vỏ'}>
              <p>
                {line.customerContainer === 'DEFECTIVE'
                  ? 'Vỏ không đạt không được nhận. Xử lý như V3: bán bình mới và thu cọc.'
                  : 'Chưa có vỏ trong tay nên không nhận ở V4. Xử lý như V2: cho mượn vỏ và thu lại sau.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => onConvert(line.customerContainer === 'DEFECTIVE' ? 'V3' : 'V2')}>
                  Chuyển sang {line.customerContainer === 'DEFECTIVE' ? 'V3 · đặt cọc' : 'V2 · mượn vỏ'}
                </Button>
                {line.customerContainer === 'NOT_BROUGHT' ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => onConvert('V3')}>Hoặc V3 · đặt cọc</Button>
                ) : null}
              </div>
            </Alert>
          ) : null}

          {warnings.map((warning) => (
            <Alert key={warning.code} variant="info">{warning.message}</Alert>
          ))}

          <div className="space-y-1.5">
            <Label htmlFor={noteId}>Ghi chú vỏ <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
            <Input
              id={noteId}
              value={line.note}
              maxLength={200}
              placeholder={line.situation ? `Ví dụ: ${CONTAINER_SITUATIONS[line.situation].shortLabel.toLowerCase()}, tình trạng vỏ, hẹn thu lại vỏ…` : 'Ghi chú về vỏ'}
              onChange={(event) => onNote(event.target.value)}
            />
          </div>
        </div>
      ) : null}
    </li>
  )
}
