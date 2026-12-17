import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { TabList, TabPanel, type TabItem } from '../../../shared/ui'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { Card } from '../../../shared/ui'
import { BorrowedTab } from '../components/BorrowedTab'
import { DepositsTab } from '../components/DepositsTab'
import { RefundTab } from '../components/RefundTab'
import { cylinderPolicy } from '../permissions'

/** WF-11 · Vỏ bình (UC-10, UC-14, UC-15, UC-24; BR-05, BR-05b). */
export function CylindersPage() {
  const [params, setParams] = useSearchParams()
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()

  const tabs = useMemo<TabItem[]>(() => {
    const list: TabItem[] = []
    if (cylinderPolicy.canViewBorrowed(user)) list.push({ id: 'borrowed', label: 'Vỏ đang mượn' })
    if (cylinderPolicy.canViewDeposits(user)) list.push({ id: 'deposits', label: 'Cọc vỏ' })
    if (cylinderPolicy.canRefundDeposit(user)) list.push({ id: 'refund', label: 'Hoàn cọc' })
    return list
  }, [user])

  const requested = params.get('tab') ?? ''
  const active = tabs.some((tab) => tab.id === requested) ? requested : (tabs[0]?.id ?? '')

  /** Đổi tab xóa các tham số điền sẵn của tab trước. */
  const go = useCallback((tab: string, extra: Record<string, string> = {}) => setParams({ tab, ...extra }), [setParams])

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Vỏ bình</h1>
        <p className="text-sm text-muted-foreground">
          {cylinderPolicy.isOwnDeliveryScope(user) ? 'Vỏ khách mượn thuộc các đơn được giao cho bạn.' : 'Theo dõi vỏ khách mượn, và dữ liệu cọc vỏ cũ.'}
        </p>
      </header>

      <DemoDataNotice>Dữ liệu vỏ và cọc dưới đây là dữ liệu mẫu; thao tác chỉ thay đổi trong phiên này và mất khi tải lại trang.</DemoDataNotice>
      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer || !user ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem mục này.</Card>
      ) : tabs.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Tài khoản của bạn chưa được cấp quyền xem vỏ bình.</Card>
      ) : (
        <>
          <TabList tabs={tabs} value={active} onValueChange={(id) => go(id)} label="Các mục vỏ bình" />
          <TabPanel id="borrowed" value={active}>
            <BorrowedTab viewer={viewer} ownScope={cylinderPolicy.isOwnDeliveryScope(user)} />
          </TabPanel>
          <TabPanel id="deposits" value={active}>
            <DepositsTab viewer={viewer} canRefund={cylinderPolicy.canRefundDeposit(user)} onStartRefund={(depositId) => go('refund', { deposit: depositId })} />
          </TabPanel>
          <TabPanel id="refund" value={active}>
            <RefundTab key={params.get('deposit') ?? ''} viewer={viewer} initialDepositId={params.get('deposit') ?? undefined} />
          </TabPanel>
        </>
      )}
    </div>
  )
}