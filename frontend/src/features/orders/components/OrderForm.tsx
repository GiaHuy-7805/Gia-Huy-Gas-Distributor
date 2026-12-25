import { ArrowLeft, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Alert, Button } from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { initialDraft, orderDraftReducer } from '../hooks/orderDraftReducer'
import { validateOrder } from '../lib/calculator'
import { buildCreateRequest } from '../lib/submitRequest'
import { deliveryPersonService } from '../services/deliveryPersonService'
import { orderRecordsService } from '../services/orderRecordsService'
import { orderService } from '../services/orderService'
import type { DeliveryPerson, OrderConfig, OrderDetail, OrderViewer } from '../types'
import { CustomerSection } from './CustomerSection'
import { DeliverySection } from './DeliverySection'
import { OrderSummaryPanel } from './OrderSummaryPanel'
import { ProductSection } from './ProductSection'

interface OrderFormProps {
  viewer: OrderViewer
  /** Có mã: sửa đơn nháp đó. */
  orderId: string | null
  onClose: () => void
  onSaved: (order: OrderDetail) => void
}

/** Form tạo và sửa đơn nháp, nằm ngay trong trang Đơn hàng. */
export function OrderForm({ viewer, orderId, onClose, onSaved }: OrderFormProps) {
  const [draft, dispatch] = useReducer(orderDraftReducer, initialDraft)
  const [config, setConfig] = useState<OrderConfig | null>(null)
  const [shippers, setShippers] = useState<DeliveryPerson[]>([])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const keyCounter = useRef(0)
  const nextKey = () => `line-${(keyCounter.current += 1)}`

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [loadedConfig, people] = await Promise.all([orderService.getOrderConfig(), deliveryPersonService.list({ activeOnly: true })])
      if (orderId) {
        const order = await orderRecordsService.get(orderId, viewer)
        if (order.status !== 'NHAP') throw new Error('Chỉ đơn nháp mới sửa được.')
        const [products, customers] = await Promise.all([orderService.searchProducts(''), orderService.searchCustomers(order.customer.phone)])
        if (cancelled) return
        dispatch({
          type: 'LOAD',
          draft: {
            customer: customers.find((item) => item.id === order.customer.id) ?? null,
            lines: order.lines.flatMap((line, index) => {
              const product = products.find((item) => (line.productId ? item.id === line.productId : item.name === line.productName))
              return product ? [{ key: `old-${index}`, product, quantity: line.quantity, shellCount: line.shell?.soldQuantity ?? (line.shell ? line.quantity : undefined) }] : []
            }),
            deliveryMode: order.fulfillment === 'GIAO_TAN_NOI' ? 'DELIVERY' : 'PICKUP',
            note: order.note ?? '',
            shipperId: order.shipper?.id ?? '',
          },
        })
      }
      if (cancelled) return
      setShippers(people)
      setConfig(loadedConfig)
    })().catch((caught: unknown) => {
      if (!cancelled) setError(getErrorMessage(caught, 'Không mở được form đơn.'))
    })
    return () => { cancelled = true }
  }, [orderId, viewer])

  const validation = useMemo(
    () => (config ? validateOrder({ customer: draft.customer, lines: draft.lines, config, dateKey: getVietnamDateKey() }) : null),
    [draft, config],
  )
  const missingShipper = draft.deliveryMode === 'DELIVERY' && !shippers.some((person) => person.id === draft.shipperId)

  const submit = async () => {
    if (submitting) return
    setAttempted(true)
    if (!draft.customer || !validation?.canSubmit || missingShipper) return
    setSubmitting(true)
    setError(null)
    try {
      const request = buildCreateRequest(draft)
      onSaved(orderId ? await orderRecordsService.updateDraft(orderId, request, viewer) : await orderService.createDraftOrder(request, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không lưu được đơn.'))
      setSubmitting(false)
    }
  }

  const issueMessage = (code: 'NO_CUSTOMER' | 'NO_LINES') => (attempted ? validation?.issues.find((issue) => issue.code === code)?.message : undefined)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Đóng</Button>
        <h2 className="text-lg font-bold">{orderId ? 'Sửa đơn nháp' : 'Tạo đơn'}</h2>
      </div>
      {error ? <Alert variant="destructive" title="Đơn chưa được lưu">{error}</Alert> : null}
      {!validation ? (
        error ? null : <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Đang tải…</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-4">
            <CustomerSection customer={draft.customer} error={issueMessage('NO_CUSTOMER')} onSelect={(customer) => dispatch({ type: 'SET_CUSTOMER', customer })} onClear={() => dispatch({ type: 'CLEAR_CUSTOMER' })} />
            <ProductSection
              customer={draft.customer}
              lines={draft.lines}
              error={issueMessage('NO_LINES')}
              preview={validation.preview}
              issues={validation.issues}
              editing={orderId !== null}
              onAdd={(product) => dispatch({ type: 'ADD_PRODUCT', product, key: nextKey() })}
              onQuantity={(key, quantity) => {
                dispatch({ type: 'SET_QUANTITY', key, quantity })
                const line = draft.lines.find((item) => item.key === key)
                if (!orderId && line && (line.shellCount ?? 0) > quantity) dispatch({ type: 'SET_SHELL_COUNT', key, count: quantity })
              }}
              onRemove={(key) => dispatch({ type: 'REMOVE_LINE', key })}
              onShellCount={(key, count) => dispatch({ type: 'SET_SHELL_COUNT', key, count })}
            />
            <DeliverySection
              customer={draft.customer}
              mode={draft.deliveryMode}
              note={draft.note}
              shipperId={draft.shipperId}
              shippers={shippers}
              shipperError={attempted && missingShipper ? 'Chọn người giao.' : undefined}
              onShipper={(shipperId) => dispatch({ type: 'SET_SHIPPER', shipperId })}
              onMode={(mode) => dispatch({ type: 'SET_DELIVERY_MODE', mode })}
              onNote={(note) => dispatch({ type: 'SET_NOTE', note })}
            />
          </div>
          <OrderSummaryPanel
            preview={validation.preview}
            submitting={submitting}
            submitLabel={orderId ? 'Lưu đơn nháp' : 'Tạo đơn nháp'}
            onSubmit={() => void submit()}
          />
        </div>
      )}
    </div>
  )
}
