import type {
  ConfirmOrderInput,
  FulfillmentType,
  OrderDetail,
  OrderLine,
  OrderShellState,
  OrderShellStatus,
  OrderStatus,
  OrderSummary,
  PaymentStatus,
  ShellAdjustment,
  ShellAllocation,
  ShellBuyback,
  ShellBuybackCondition,
  ShellSize,
} from '../types'

export interface BackendOrderSummary {
  id: string
  code: string
  invoiceId: string | null
  invoiceNumber: string | null
  invoiceIssuedAt: string | null
  createdAt: string
  customerId: string
  customerName: string
  customerPhone: string
  customerGroup: 'LE' | 'QUAN' | 'VANG_LAI'
  itemsSummary: string
  shellStatus: OrderShellStatus | null
  shellQuantity: number
  shellBorrowedQuantity: number
  status: string
  paymentStatus: string
  paymentConfirmedAt: string | null
  fulfillmentType: string
  goodsAmount: number
  shellChargeAmount: number
  shellBuybackCreditAmount: number
  totalAmount: number
  paidAmount: number
  debtAmount: number
  storePayoutAmount: number
  storePayoutConfirmedAt: string | null
  sellerId: string
  sellerName: string
  shipperId: string | null
  shipperName: string | null
  parentOrderId: string | null
  parentInvoiceNumber: string | null
}

export interface BackendOrderItem {
  id: string
  productId: string
  productCode: string
  productName: string
  categoryName: string
  brandName: string
  cylinderWeightKg: number | null
  unit: string
  quantity: number
  originalRequestedQuantity: number
  quantityAdjustmentReason: string | null
  unitPrice: number
  priceSource?: 'GIA_MAC_DINH' | 'GIA_THOA_THUAN'
  goodsAmount: number
  hasShell: boolean
  shellQuantity: number
  shellUnitPrice: number | null
  shellChargeAmount: number
}

export interface BackendOrderPayment {
  id: string
  paidAt: string
  amount: number
  method: string
  actorId: string
  actorName: string
}

export interface BackendOrderShellResolution {
  id: string
  orderItemId: string
  cylinderWeightKg: number | null
  resolutionType: 'COLLECTED' | 'BORROWED' | 'BUYBACK'
  quantity: number
  buybackCondition: string | null
  buybackUnitPrice: number | null
  adjustmentAmount: number
  confirmedAt: string
  actorId: string
  actorName: string
}

export interface BackendOrderDetail {
  summary: BackendOrderSummary
  customerAddress: string
  deliveryAddress: string
  note: string
  lines: BackendOrderItem[]
  payments: BackendOrderPayment[]
  shellResolutions: BackendOrderShellResolution[]
  debtDueDate: string | null
  shellOutstanding: number
  cancelledAt: string | null
  cancelledByName: string | null
}

export function mapOrderStatus(status: string): OrderStatus {
  switch (status?.toUpperCase()) {
    case 'COMPLETED':
    case 'HOAN_THANH':
      return 'HOAN_THANH'
    case 'CANCELLED':
    case 'HUY':
      return 'HUY'
    default:
      return 'NHAP'
  }
}

export function mapPaymentStatus(status: string | null, paymentConfirmedAt: string | null): PaymentStatus | null {
  if (!paymentConfirmedAt && status === 'UNPAID') return null
  switch (status?.toUpperCase()) {
    case 'PAID':
    case 'DA_THANH_TOAN':
      return 'DA_THANH_TOAN'
    case 'PARTIALLY_PAID':
    case 'TRA_MOT_PHAN':
      return 'TRA_MOT_PHAN'
    case 'UNPAID':
    case 'CHUA_THANH_TOAN':
      return 'CHUA_THANH_TOAN'
    default:
      return null
  }
}

export function mapFulfillment(type: string): FulfillmentType {
  return type?.toUpperCase() === 'DELIVERY' || type?.toUpperCase() === 'GIAO_TAN_NOI'
    ? 'GIAO_TAN_NOI'
    : 'TAI_CUA_HANG'
}

export function mapBuybackConditionFromBackend(cond: string | null): ShellBuybackCondition {
  switch (cond?.toUpperCase()) {
    case 'SAME_BRAND_NEW':
    case 'CUNG_HANG_MOI':
      return 'CUNG_HANG_MOI'
    case 'SAME_BRAND_USED':
    case 'CUNG_HANG_CU':
      return 'CUNG_HANG_CU'
    default:
      return 'KHAC_HANG'
  }
}

export function mapBuybackConditionToBackend(cond: ShellBuybackCondition): string {
  switch (cond) {
    case 'CUNG_HANG_MOI':
      return 'SAME_BRAND_NEW'
    case 'CUNG_HANG_CU':
      return 'SAME_BRAND_USED'
    case 'KHAC_HANG':
      return 'OTHER_BRAND'
  }
}

export function mapOrderSummary(row: BackendOrderSummary): OrderSummary {
  const status = mapOrderStatus(row.status)
  return {
    id: row.id,
    code: row.code,
    createdAt: row.createdAt,
    customer: {
      id: row.customerId,
      name: row.customerName,
      phone: row.customerPhone,
      group: row.customerGroup,
    },
    itemsSummary: row.itemsSummary,
    shellStatus: row.shellStatus,
    shellQuantity: row.shellQuantity,
    shellOutstanding: row.shellBorrowedQuantity,
    totalAmount: row.totalAmount,
    paidAmount: row.paidAmount,
    debtAmount: row.debtAmount,
    storePayoutAmount: row.storePayoutAmount,
    storePayoutConfirmedAt: row.storePayoutConfirmedAt,
    seller: { id: row.sellerId, fullName: row.sellerName },
    shipper: row.shipperId && row.shipperName ? { id: row.shipperId, fullName: row.shipperName } : null,
    fulfillment: mapFulfillment(row.fulfillmentType),
    status,
    paymentStatus: status === 'HOAN_THANH' ? mapPaymentStatus(row.paymentStatus, row.paymentConfirmedAt ?? row.createdAt) : mapPaymentStatus(row.paymentStatus, row.paymentConfirmedAt),
    paymentConfirmedAt: row.paymentConfirmedAt,
    ...(row.parentOrderId && row.parentInvoiceNumber
      ? { supplementOf: { orderId: row.parentOrderId, invoiceNumber: row.parentInvoiceNumber } }
      : {}),
  }
}

export function mapOrderDetail(dto: BackendOrderDetail): OrderDetail {
  const summary = mapOrderSummary(dto.summary)
  const lines: OrderLine[] = dto.lines.map((l) => {
    const size: ShellSize | null = l.hasShell ? (l.cylinderWeightKg === 45 ? 'LON' : 'NHO') : null
    return {
      id: l.id,
      productId: l.productId,
      productName: l.productName,
      categoryName: l.categoryName,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      priceSource: l.priceSource ?? 'GIA_MAC_DINH',
      discountAmount: 0,
      lineAmount: l.goodsAmount,
      shell: size
        ? {
            size,
            chargePerUnit: l.shellUnitPrice ?? 0,
            soldQuantity: l.shellQuantity,
          }
        : null,
    }
  })

  const resolutions = dto.shellResolutions ?? []
  const buybacks: ShellBuyback[] = resolutions
    .filter((r) => r.resolutionType === 'BUYBACK')
    .map((r) => ({
      size: r.cylinderWeightKg === 45 ? 'LON' : 'NHO',
      condition: mapBuybackConditionFromBackend(r.buybackCondition),
      quantity: r.quantity,
      unitPrice: r.buybackUnitPrice ?? 0,
    }))

  const allocations: ShellAllocation[] = lines
    .filter((l) => l.shell !== null)
    .map((l) => {
      const lineRes = resolutions.filter((r) => r.orderItemId === l.id)
      const exchange = lineRes.filter((r) => r.resolutionType === 'COLLECTED').reduce((s, r) => s + r.quantity, 0)
      const borrow = lineRes.filter((r) => r.resolutionType === 'BORROWED').reduce((s, r) => s + r.quantity, 0)
      const buy = l.shell?.soldQuantity ?? Math.max(0, l.quantity - exchange - borrow)
      return {
        lineId: l.id,
        size: l.shell!.size,
        buy,
        exchange,
        borrow,
      }
    })

  const firstConfirmed = resolutions[0]
  const borrowedTotal = dto.summary.shellBorrowedQuantity
  const returnedQuantity = Math.max(0, borrowedTotal - (dto.shellOutstanding ?? 0))

  const shell: OrderShellState | null =
    summary.shellQuantity > 0
      ? {
          status: summary.shellStatus ?? 'CHUA_XAC_NHAN',
          quantity: summary.shellQuantity,
          confirmedAt: firstConfirmed?.confirmedAt ?? (summary.status === 'HOAN_THANH' ? dto.summary.invoiceIssuedAt : null),
          confirmedBy: firstConfirmed ? { id: firstConfirmed.actorId, fullName: firstConfirmed.actorName } : null,
          allocations: summary.status === 'NHAP' ? [] : allocations,
          borrowedQuantity: borrowedTotal,
          buybacks,
          ...(borrowedTotal > 0 ? { returnedQuantity } : {}),
        }
      : null

  const shellAdjustments: ShellAdjustment[] = resolutions
    .filter((r) => r.adjustmentAmount !== 0)
    .map((r) => ({
      id: r.id,
      kind: r.resolutionType === 'BUYBACK' ? 'TRU_THU_MUA_VO' : 'BO_TIEN_VO',
      amount: r.adjustmentAmount,
      quantity: r.quantity,
      size: r.cylinderWeightKg === 45 ? 'LON' : 'NHO',
      condition: r.resolutionType === 'BUYBACK' ? mapBuybackConditionFromBackend(r.buybackCondition) : null,
      at: r.confirmedAt,
      by: { id: r.actorId, fullName: r.actorName },
    }))

  const payments = (dto.payments ?? []).map((p) => ({
    id: p.id,
    paidAt: p.paidAt,
    amount: p.amount,
    method: p.method,
    receivedBy: { id: p.actorId, fullName: p.actorName },
  }))

  const invoiceNumber = dto.summary.invoiceNumber ?? dto.summary.code
  const invoice =
    summary.status === 'HOAN_THANH' && dto.summary.invoiceId
      ? {
          id: dto.summary.invoiceId,
          number: invoiceNumber,
          issuedAt: dto.summary.invoiceIssuedAt ?? dto.summary.createdAt,
        }
      : null

  const cancellation =
    summary.status === 'HUY' && dto.cancelledAt
      ? {
          reason: dto.note ?? '',
          cancelledAt: dto.cancelledAt,
          cancelledBy: { id: 'admin', fullName: dto.cancelledByName ?? 'Quản trị' },
          cancelledFrom: 'NHAP' as const,
        }
      : null

  const events: OrderDetail['events'] = [
    {
      id: `${summary.id}-create`,
      type: 'TAO_DON',
      at: summary.createdAt,
      actor: summary.seller,
      description: 'Tạo đơn nháp',
    },
    ...(summary.status === 'HOAN_THANH'
      ? [
          {
            id: `${summary.id}-complete`,
            type: 'HOAN_THANH' as const,
            at: dto.summary.invoiceIssuedAt ?? summary.createdAt,
            actor: summary.seller,
            description: `Hoàn thành đơn, phát hành hóa đơn ${invoiceNumber}`,
          },
        ]
      : []),
    ...(cancellation
      ? [
          {
            id: `${summary.id}-cancel`,
            type: 'HUY' as const,
            at: cancellation.cancelledAt,
            actor: cancellation.cancelledBy,
            description: cancellation.reason ? `Hủy đơn nháp: ${cancellation.reason}` : 'Hủy đơn nháp',
          },
        ]
      : []),
  ]

  return {
    ...summary,
    shellOutstanding: dto.shellOutstanding,
    customerAddress: dto.customerAddress ?? '',
    deliveryAddress: dto.deliveryAddress || null,
    note: dto.note || undefined,
    lines,
    subtotalAmount: dto.summary.goodsAmount,
    goodsAmount: dto.summary.goodsAmount,
    discountAmount: 0,
    shellChargeAmount: dto.summary.shellChargeAmount,
    shell,
    shellAdjustments,
    storePayout:
      dto.summary.storePayoutAmount > 0 && dto.summary.storePayoutConfirmedAt
        ? {
            confirmedAmount: dto.summary.storePayoutAmount,
            confirmedAt: dto.summary.storePayoutConfirmedAt,
            confirmedBy: summary.seller,
          }
        : null,
    payments,
    debtDueDate: dto.debtDueDate ? `${dto.debtDueDate}T00:00:00+07:00` : null,
    debtPeriodDays: null,
    invoiceNumber,
    revisions: [
      {
        revision: 1,
        at: summary.createdAt,
        by: summary.seller,
        totalAmount: summary.totalAmount,
        lines,
      },
    ],
    invoice,
    cancellation,
    events,
  }
}

export function buildConfirmOrderPayload(order: OrderDetail, input: ConfirmOrderInput) {
  const shellResolutions: { orderItemId: string; collectedQuantity: number; borrowedQuantity: number }[] = []

  if (input.shell) {
    const remainingBySize = new Map<ShellSize, { exchange: number; borrow: number }>()
    for (const alloc of input.shell.allocations) {
      if (alloc.lineId) {
        shellResolutions.push({
          orderItemId: alloc.lineId,
          collectedQuantity: alloc.exchange,
          borrowedQuantity: alloc.borrow,
        })
      } else {
        const cur = remainingBySize.get(alloc.size) ?? { exchange: 0, borrow: 0 }
        cur.exchange += alloc.exchange
        cur.borrow += alloc.borrow
        remainingBySize.set(alloc.size, cur)
      }
    }

    if (remainingBySize.size > 0) {
      for (const line of order.lines) {
        if (!line.shell) continue
        if (shellResolutions.some((r) => r.orderItemId === line.id)) continue
        const bucket = remainingBySize.get(line.shell.size)
        if (!bucket) continue
        const expected = Math.max(0, line.quantity - (line.shell.soldQuantity ?? 0))
        const collected = Math.min(expected, bucket.exchange)
        bucket.exchange -= collected
        const borrowed = Math.min(expected - collected, bucket.borrow)
        bucket.borrow -= borrowed
        shellResolutions.push({
          orderItemId: line.id,
          collectedQuantity: collected,
          borrowedQuantity: borrowed,
        })
      }
    }
  }

  const buybacks = (input.shell?.buybacks ?? []).map((b) => ({
    cylinderWeightKg: b.size === 'LON' ? 45 : 12,
    condition: mapBuybackConditionToBackend(b.condition),
    quantity: b.quantity,
    returnedBrandId: null,
  }))

  return {
    shellResolutions,
    buybacks,
    cashReceivedAmount: input.amount ?? 0,
    debtDueDate: input.debtDueDate,
    approveShortage: input.approveShortage,
    shortageReason: input.shortageReason ?? null,
    payoutConfirmed: input.payoutConfirmed,
    note: input.shell?.note ?? null,
  }
}
