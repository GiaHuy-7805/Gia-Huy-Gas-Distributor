import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { CustomerGroup, DebtReport, InventoryReport, ReportFilter, RevenueReport } from '../types'

export interface ReportService {
  /** UC-21 · BR-23: doanh thu theo ngày/tuần/tháng kèm so sánh kỳ trước. */
  revenue(filter: ReportFilter): Promise<RevenueReport>
  /** UC-20 · BR-22: tồn hiện tại và mặt hàng dưới mức tối thiểu. Không phụ thuộc khoảng ngày. */
  inventory(): Promise<InventoryReport>
  /** Công nợ tại thời điểm hiện tại, theo nhóm khách. Không phụ thuộc khoảng ngày. */
  debt(group: CustomerGroup | 'ALL'): Promise<DebtReport>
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
}

/** Mock được nạp động nên dữ liệu mô phỏng không nằm trong bản chạy thật. */
const loadMock = () => import('../mocks/mockReportService').then((module) => module.mockReportService)

const lazyMockReportService: ReportService = {
  revenue: async (filter) => (await loadMock()).revenue(filter),
  inventory: async () => (await loadMock()).inventory(),
  debt: async (group) => (await loadMock()).debt(group),
}

export const reportService: ReportService = selectAdapter<ReportService>({
  mock: lazyMockReportService,
  live: liveReportService,
})
