import { Clock, Flame, PhoneCall, Plus, TriangleAlert } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { FilterChip } from '../../../shared/components/FilterChip'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatDate, formatQuantity } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { RefillReminderReport, RefillUrgency } from '../types'
import { ExportCsvButton, Kpi } from './ReportParts'

function csvRows(report: RefillReminderReport) {
  return [
    ['Danh sách khách hàng sắp hết gas cần gọi chăm sóc'],
    [],
    ['STT', 'Mã KH', 'Khách hàng', 'SĐT', 'Địa chỉ', 'Nhóm', 'Sản phẩm hay dùng', 'Ngày mua gần nhất', 'Chu kỳ dự kiến (ngày)', 'Đã qua (ngày)', 'Mức độ'],
    ...report.items.map((item, idx) => [
      idx + 1,
      item.code,
      item.name,
      item.phone,
      item.address,
      item.group,
      `${item.lastProductName} ×${item.lastQuantity}`,
      item.lastOrderDate,
      item.estimatedCycleDays,
      item.daysSinceLastOrder,
      item.urgency === 'QUA_CHU_KY' ? `Quá chu kỳ ${Math.abs(item.daysUntilDue)} ngày` : `Sắp hết trong ${item.daysUntilDue} ngày`,
    ]),
  ]
}

export function RefillReminderTab() {
  const [filter, setFilter] = useState<'ALL' | RefillUrgency>('ALL')
  const load = useCallback(() => reportService.refillReminders(), [])
  const { status, data, error, reload } = useAsyncResource(load)

  if (!data) {
    return status === 'error'
      ? <Card><ErrorState error={error} onRetry={reload} /></Card>
      : <Card><LoadingBlock label="Đang phân tích chu kỳ dùng gas của khách hàng…" /></Card>
  }

  const rows = data.items.filter((item) => filter === 'ALL' || item.urgency === filter)

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi icon={Flame} label="Khách cần chăm sóc" value={formatQuantity(data.totalCount)}>
          Tính tự động theo lịch sử mua gas của từng khách
        </Kpi>
        <Kpi icon={TriangleAlert} label="Đã quá chu kỳ dự kiến" value={formatQuantity(data.overdueCount)} tone={data.overdueCount > 0 ? 'danger' : undefined}>
          Ưu tiên gọi hỏi thăm trước kẻo khách đổi đại lý
        </Kpi>
        <Kpi icon={Clock} label="Sắp hết gas (≤ 5 ngày)" value={formatQuantity(data.dueSoonCount)} tone={data.dueSoonCount > 0 ? 'warning' : undefined}>
          Chuẩn bị tuyến giao & gợi ý đổi bình sớm
        </Kpi>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Danh sách khách sắp hết gas</CardTitle>
            <CardDescription>
              Quán ăn mặc định chu kỳ 7 ngày (hoặc trung bình lịch sử); hộ gia đình mặc định 25 ngày. Bấm <strong>Tạo đơn</strong> để mở form sẵn thông tin khách.
            </CardDescription>
          </div>
          <ExportCsvButton fileName="khach-sap-het-gas.csv" buildRows={() => csvRows(data)} />
        </CardHeader>

        <div className="flex flex-wrap items-center gap-1.5 border-y bg-muted/20 px-5 py-2.5">
          <FilterChip pressed={filter === 'ALL'} onClick={() => setFilter('ALL')}>
            Tất cả ({data.totalCount})
          </FilterChip>
          <FilterChip pressed={filter === 'QUA_CHU_KY'} onClick={() => setFilter('QUA_CHU_KY')}>
            Quá chu kỳ ({data.overdueCount})
          </FilterChip>
          <FilterChip pressed={filter === 'SAP_HET'} onClick={() => setFilter('SAP_HET')}>
            Sắp hết trong 5 ngày ({data.dueSoonCount})
          </FilterChip>
        </div>

        <CardContent className="p-0">
          {rows.length === 0 ? (
            <EmptyState
              icon={Flame}
              title="Chưa có khách nào đến chu kỳ gọi lại"
              description="Khi khách có lịch sử mua gas gần đến hoặc vượt chu kỳ trung bình, danh sách sẽ tự xuất hiện tại đây."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Gas hay dùng</TableHead>
                  <TableHead>Mua gần nhất</TableHead>
                  <TableHead>Tình trạng chu kỳ</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item, idx) => (
                  <TableRow key={item.customerId}>
                    <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={ROUTE_PATHS.customerDetail(item.customerId)} className="font-semibold text-primary hover:underline">
                          {item.name}
                        </Link>
                        <StatusBadge status={item.group} />
                      </div>
                      <a
                        href={`tel:${item.phone.replace(/\s+/g, '')}`}
                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium tabular-nums text-muted-foreground hover:text-primary"
                      >
                        <PhoneCall className="h-3 w-3" aria-hidden="true" /> {item.phone}
                      </a>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">{item.lastProductName}</p>
                      <p className="text-xs text-muted-foreground">
                        Lần gần nhất: {item.lastQuantity} bình · đã mua {item.gasOrderCount} lần
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <p className="tabular-nums">{formatDate(item.lastOrderDate)}</p>
                      <p className="text-xs text-muted-foreground">Cách đây {item.daysSinceLastOrder} ngày (chu kỳ ~{item.estimatedCycleDays} ngày)</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {item.urgency === 'QUA_CHU_KY' ? (
                        <Badge variant="destructive">Quá chu kỳ {Math.abs(item.daysUntilDue)} ngày</Badge>
                      ) : item.daysUntilDue === 0 ? (
                        <Badge variant="warning">Đến chu kỳ hôm nay</Badge>
                      ) : (
                        <Badge variant="warning">Còn ~{item.daysUntilDue} ngày</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm">
                        <Link to={`${ROUTE_PATHS.orders}?create=1&customerId=${encodeURIComponent(item.customerId)}`}>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Tạo đơn
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
