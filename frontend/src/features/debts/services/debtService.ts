import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { Page } from '../../../shared/api/types'
import { mockDebtService } from '../mocks/mockDebtService'
import type {
  CustomerGroup,
  DebtReminders,
  DebtSummary,
  DebtSummaryQuery,
  PaymentInput,
  PaymentMethod,
  ReceivableDetail,
  ReceivableQuery,
  ReceivableStatus,
  ReceivableSummary,
} from '../types'

export interface DebtService {
  summary(query: DebtSummaryQuery): Promise<DebtSummary>
  list(query: ReceivableQuery): Promise<Page<ReceivableSummary>>
  get(receivableId: string): Promise<ReceivableDetail>
  recordPayment(receivableId: string, input: PaymentInput, actorId?: string): Promise<ReceivableDetail>
  listPaymentMethods(): Promise<PaymentMethod[]>
  reminders(): Promise<DebtReminders>
}

interface BackendReceivable {
  id: string
  orderId: string
  orderCode: string
  customerId: string
  customerCode: string
  customerName: string
  group: CustomerGroup
  debtCycleId: string | null
  cycleStart?: string | null
  cycleDueDate?: string | null
  amountDue: number
  amountPaid: number
  remaining: number
  status: ReceivableStatus
  dueDate: string
  createdAt: string
}

function formatDm(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

const mapReceivable = (r: BackendReceivable): ReceivableSummary => ({
  id: r.id,
  kind: r.debtCycleId ? 'PERIOD' : 'ORDER',
  customerId: r.customerId,
  customerCode: r.customerCode,
  customerName: r.customerName,
  group: r.group,
  label: r.debtCycleId && r.cycleStart && r.cycleDueDate
    ? `Kỳ ${formatDm(r.cycleStart)} – ${formatDm(r.cycleDueDate)}`
    : `Đơn ${r.orderCode}`,
  periodStart: r.cycleStart ?? null,
  earliestOrderDate: r.createdAt.slice(0, 10),
  dueDate: r.dueDate,
  orderCount: 1,
  totalAmount: r.amountDue,
  paidAmount: r.amountPaid,
  remaining: r.remaining,
  status: r.status,
  isDemo: false,
})

interface BackendReceivableDetail {
  summary: BackendReceivable
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  shipperName: string | null
  payments: { id: string; paidAt: string; amount: number; method: string; actorName: string }[]
}

const mapDetail = (r: BackendReceivable, extra?: Omit<BackendReceivableDetail, 'summary'>): ReceivableDetail => ({
  ...mapReceivable(r),
  termDays: 30,
  orders: [{
    orderId: r.orderId,
    orderCode: r.orderCode,
    orderDate: r.createdAt.slice(0, 10),
    amount: r.amountDue,
    remaining: r.remaining,
    deliveryType: extra?.deliveryType ?? 'TAI_CUA_HANG',
    shipperName: extra?.shipperName ?? null,
  }],
  payments: (extra?.payments ?? []).map((p) => ({
    id: p.id,
    orderCode: r.orderCode,
    isDebtCollection: true,
    paidAt: p.paidAt.slice(0, 10),
    amount: p.amount,
    methodCode: 'TIEN_MAT',
    methodName: p.method,
    receivedBy: p.actorName,
    recordedAt: p.paidAt,
    note: '',
  })),
})

const liveDebtService: DebtService = {
  async summary(query) {
    const s = await apiRequest<{
      totalOutstandingAmount: number; totalOutstandingCount: number
      dueTodayAmount: number; dueTodayCount: number
      overdueAmount: number; overdueCount: number
      collectedAmount: number; collectedCount: number
    }>('/api/v1/debts/summary', {
      query: {
        group: query.group === 'ALL' ? undefined : query.group,
        collectedFrom: query.collectedFrom || undefined,
        collectedTo: query.collectedTo || undefined,
      },
    })
    return {
      totalOutstanding: { amount: s.totalOutstandingAmount, count: s.totalOutstandingCount },
      dueToday: { amount: s.dueTodayAmount, count: s.dueTodayCount },
      overdue: { amount: s.overdueAmount, count: s.overdueCount },
      collected: { amount: s.collectedAmount ?? 0, count: s.collectedCount ?? 0, from: query.collectedFrom, to: query.collectedTo },
    }
  },
  async list(query) {
    const page = await apiRequest<Page<BackendReceivable>>('/api/v1/debts', {
      query: {
        q: query.q || undefined,
        group: query.group === 'ALL' ? undefined : query.group,
        status: query.status === 'ALL' ? undefined : query.status,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return { ...page, items: page.items.map(mapReceivable) }
  },
  async get(receivableId) {
    const detail = await apiRequest<BackendReceivableDetail>(`/api/v1/debts/${receivableId}`)
    return mapDetail(detail.summary, {
      deliveryType: detail.deliveryType,
      shipperName: detail.shipperName,
      payments: detail.payments,
    })
  },
  async recordPayment(receivableId, input) {
    await apiRequest<BackendReceivable>(`/api/v1/debts/${receivableId}/payments`, {
      method: 'POST',
      body: { amount: input.amount, note: input.note },
    })
    return liveDebtService.get(receivableId)
  },
  listPaymentMethods: async () => [{ code: 'TIEN_MAT', name: 'Tiền mặt' }],
  async reminders() {
    const [dueToday, overdue] = await Promise.all([
      liveDebtService.list({ q: '', group: 'ALL', status: 'DEN_HAN', dueFrom: null, dueTo: null, page: 1, pageSize: 50 }),
      liveDebtService.list({ q: '', group: 'ALL', status: 'QUA_HAN', dueFrom: null, dueTo: null, page: 1, pageSize: 50 }),
    ])
    return {
      dueToday: [...dueToday.items],
      overdue: [...overdue.items],
      dueTodayTotal: { amount: dueToday.items.reduce((s, i) => s + i.remaining, 0), count: dueToday.items.length },
      overdueTotal: { amount: overdue.items.reduce((s, i) => s + i.remaining, 0), count: overdue.items.length },
      generatedAt: new Date().toISOString(),
    }
  },
}

export const debtService: DebtService = selectAdapter<DebtService>({
  mock: mockDebtService,
  live: liveDebtService,
})
