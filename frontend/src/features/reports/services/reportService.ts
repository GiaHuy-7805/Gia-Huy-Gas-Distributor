import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type {
  CustomerGroup,
  DebtReport,
  InventoryReport,
  RefillReminderReport,
  ReportFilter,
  RevenueReport,
  ShipperPerformanceReport,
  ShipperSettlementReport,
} from '../types'

export interface ReportService {
  revenue(filter: ReportFilter): Promise<RevenueReport>
  inventory(): Promise<InventoryReport>
  debt(group: CustomerGroup | 'ALL'): Promise<DebtReport>
  shipperSettlement(date: string): Promise<ShipperSettlementReport>
  refillReminders(): Promise<RefillReminderReport>
  shipperPerformance(range: { from: string; to: string }): Promise<ShipperPerformanceReport>
}

const liveReportService: ReportService = {
  revenue: (filter) =>
    apiRequest<RevenueReport>('/api/v1/reports/revenue', {
      query: {
        from: filter.range.from,
        to: filter.range.to,
        granularity: filter.granularity,
        group: filter.group,
      },
    }),
  inventory: () => apiRequest<InventoryReport>('/api/v1/reports/inventory'),
  debt: (group) => apiRequest<DebtReport>('/api/v1/reports/debts', { query: { group } }),
  shipperSettlement: (date) =>
    apiRequest<ShipperSettlementReport>('/api/v1/reports/shipper-settlement', {
      query: { date: date || undefined },
    }),
  refillReminders: () => apiRequest<RefillReminderReport>('/api/v1/reports/refill-reminders'),
  shipperPerformance: (range) =>
    apiRequest<ShipperPerformanceReport>('/api/v1/reports/shipper-performance', {
      query: { from: range.from || undefined, to: range.to || undefined },
    }),
}

const loadMock = () => import('../mocks/mockReportService').then((module) => module.mockReportService)

const lazyMockReportService: ReportService = {
  revenue: async (filter) => (await loadMock()).revenue(filter),
  inventory: async () => (await loadMock()).inventory(),
  debt: async (group) => (await loadMock()).debt(group),
  shipperSettlement: async (date) => (await loadMock()).shipperSettlement(date),
  refillReminders: async () => (await loadMock()).refillReminders(),
  shipperPerformance: async (range) => (await loadMock()).shipperPerformance(range),
}

export const reportService: ReportService = selectAdapter<ReportService>({
  mock: lazyMockReportService,
  live: liveReportService,
})
