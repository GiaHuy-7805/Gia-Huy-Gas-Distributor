import { Pencil, PowerOff, RotateCcw } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { useToast } from '../../../shared/hooks/useToast'
import { Badge, Button, StatusBadge, Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { useActor } from '../../auth/useActor'
import { CustomerOverview } from '../components/CustomerOverview'
import { DebtsTab, OrdersTab, PaymentsTab, ShellsTab } from '../components/CustomerTabs'
import { PricesTab } from '../components/PricesTab'
import { getCustomerCapabilities } from '../permissions'
import { customerService } from '../services/customerService'
import type { CustomerDetail } from '../types'

/** UC-05 · Chi tiết khách hàng: tổng quan, đơn, công nợ, thanh toán, vỏ & cọc, giá thỏa thuận. */
export function CustomerDetailPage() {
  const { customerId = '' } = useParams()
  const actor = useActor()
  const capabilities = getCustomerCapabilities(actor)
  const notify = useToast()
  const [tab, setTab] = useState('overview')
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [statusPending, setStatusPending] = useState(false)

  const load = useCallback(() => customerService.get(customerId), [customerId])
  const { status, data: customer, error, reload } = useAsyncResource(load)

  if (!capabilities.canView) return <ForbiddenPage />

  if (!customer) {
    return (
      <div className="space-y-4">
        <PageHeader title="Chi tiết khách hàng" back={{ to: ROUTE_PATHS.customers, label: 'Danh sách khách hàng' }} />
        {status === 'error' ? <ErrorState error={error} onRetry={reload} /> : <LoadingBlock label="Đang tải thông tin khách…" />}
      </div>
    )
  }

  const stopping = customer.status === 'HOAT_DONG'

  const changeStatus = async (target: CustomerDetail) => {
    setStatusPending(true)
    try {
      await customerService.setStatus(target.id, stopping ? 'NGUNG' : 'HOAT_DONG')
      notify({ title: stopping ? 'Đã ngừng giao dịch với khách' : 'Đã mở lại giao dịch với khách', description: target.name, variant: 'success' })
      setStatusDialogOpen(false)
      reload()
    } catch (caught) {
      notify({ title: 'Không đổi được trạng thái', description: getErrorMessage(caught), variant: 'error' })
    } finally {
      setStatusPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ to: ROUTE_PATHS.customers, label: 'Danh sách khách hàng' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {customer.name}
            <StatusBadge status={customer.group} />
            <StatusBadge status={customer.status} />
            {customer.isDemo ? <Badge variant="warning">Demo</Badge> : null}
          </span>
        }
        description={<span className="font-mono">{customer.code}</span>}
        actions={
          <>
            {capabilities.canEdit ? (
              <Button variant="outline" asChild>
                <Link to={ROUTE_PATHS.customerEdit(customer.id)}><Pencil className="h-4 w-4" aria-hidden="true" /> Sửa thông tin</Link>
              </Button>
            ) : null}
            {capabilities.canChangeStatus ? (
              <Button variant={stopping ? 'destructive' : 'default'} onClick={() => setStatusDialogOpen(true)}>
                {stopping ? <PowerOff className="h-4 w-4" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                {stopping ? 'Ngừng giao dịch' : 'Mở lại giao dịch'}
              </Button>
            ) : null}
          </>
        }
      />
      <DemoDataNotice scope="Hồ sơ khách hàng" />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Thông tin khách hàng">
          <TabsTrigger value="overview">Tổng quan</TabsTrigger>
          {capabilities.canViewOrders ? <TabsTrigger value="orders">Đơn hàng ({customer.orders.length})</TabsTrigger> : null}
          {capabilities.canViewDebts ? <TabsTrigger value="debts">Công nợ</TabsTrigger> : null}
          {capabilities.canViewDebts ? <TabsTrigger value="payments">Thanh toán</TabsTrigger> : null}
          {capabilities.canViewShells ? <TabsTrigger value="shells">Vỏ &amp; cọc</TabsTrigger> : null}
          {capabilities.canViewPrices ? <TabsTrigger value="prices">Giá thỏa thuận</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="overview"><CustomerOverview customer={customer} capabilities={capabilities} /></TabsContent>
        {capabilities.canViewOrders ? <TabsContent value="orders"><OrdersTab customer={customer} /></TabsContent> : null}
        {capabilities.canViewDebts ? <TabsContent value="debts"><DebtsTab customer={customer} /></TabsContent> : null}
        {capabilities.canViewDebts ? <TabsContent value="payments"><PaymentsTab customer={customer} /></TabsContent> : null}
        {capabilities.canViewShells ? <TabsContent value="shells"><ShellsTab customer={customer} /></TabsContent> : null}
        {capabilities.canViewPrices ? <TabsContent value="prices"><PricesTab customer={customer} capabilities={capabilities} onChanged={reload} /></TabsContent> : null}
      </Tabs>

      <ConfirmDialog
        open={statusDialogOpen}
        onOpenChange={setStatusDialogOpen}
        title={stopping ? 'Ngừng giao dịch với khách này?' : 'Mở lại giao dịch với khách này?'}
        description={`${customer.name} (${customer.code})`}
        confirmLabel={stopping ? 'Ngừng giao dịch' : 'Mở lại giao dịch'}
        destructive={stopping}
        loading={statusPending}
        onConfirm={() => changeStatus(customer)}
      >
        {
          stopping ? (
            <ul className="list-disc space-y-1 pl-5">
              <li>Hồ sơ và toàn bộ lịch sử đơn, hóa đơn, thanh toán được giữ nguyên; khách không bị xóa.</li>
              <li>
                Các khoản vẫn còn hiệu lực và cần xử lý riêng: nợ {formatVnd(customer.totalDebt)}, {customer.shellBorrowedCount} vỏ đang mượn, cọc vỏ cũ {formatVnd(customer.depositHeld)}.
              </li>
            </ul>
          ) : (
            <p>Khách trở lại trạng thái đang giao dịch; lịch sử cũ không thay đổi.</p>
          )
        }
      </ConfirmDialog>
    </div>
  )
}
