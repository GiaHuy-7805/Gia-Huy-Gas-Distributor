import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ErrorState, LoadingBlock } from '../../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../../shared/hooks/useAsyncResource'
import { useToast } from '../../../../shared/hooks/useToast'
import { Button, StatusBadge, Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../shared/ui'
import type { AuthUser } from '../../../auth/types'
import { RecordPaymentDialog } from '../../../debts/components/RecordPaymentDialog'
import { getDebtCapabilities } from '../../../debts/permissions'
import type { ReceivableSummary } from '../../../debts/types'
import type { CustomerCapabilities } from '../../permissions'
import { formatPhone } from '../../rules'
import { customerService } from '../../services/customerService'
import { DebtPanel } from './DebtPanel'
import { HistoryPanel } from './HistoryPanel'
import { loadOpenReceivables } from './nearestDueDates'
import { ReturnShellsDialog } from './ReturnShellsDialog'
import { ShellPanel, type ReturnTarget } from './ShellPanel'

export type DrawerTab = 'debts' | 'containers' | 'orders'

interface CustomerDrawerProps {
  customerId: string
  tab: DrawerTab
  onTabChange: (tab: DrawerTab) => void
  onClose: () => void
  /** Gọi sau khi thu nợ hoặc thu hồi vỏ để bảng phía sau cập nhật. */
  onChanged: () => void
  actor: AuthUser | null
  capabilities: CustomerCapabilities
  returnFocus: () => void
}

/** Ngăn bên phải của trang Khách hàng: Công nợ, Vỏ, Lịch sử đơn. */
export function CustomerDrawer({ customerId, tab, onTabChange, onClose, onChanged, actor, capabilities, returnFocus }: CustomerDrawerProps) {
  const notify = useToast()
  const [paying, setPaying] = useState<ReceivableSummary | null>(null)
  const [returning, setReturning] = useState<ReturnTarget | null>(null)

  const loadCustomer = useCallback(() => customerService.get(customerId), [customerId])
  const detail = useAsyncResource(loadCustomer)
  const customer = detail.data?.id === customerId ? detail.data : null

  const code = customer?.code
  const canViewDebts = capabilities.canViewDebts
  const loadReceivables = useCallback(
    () => (code && canViewDebts ? loadOpenReceivables(customerId, code) : Promise.resolve([])),
    [customerId, code, canViewDebts],
  )
  const receivables = useAsyncResource(loadReceivables, { keepPreviousData: true })

  const tabs: { id: DrawerTab; label: string }[] = []
  if (canViewDebts) tabs.push({ id: 'debts', label: 'Công nợ' })
  if (capabilities.canViewShells) tabs.push({ id: 'containers', label: 'Vỏ' })
  if (capabilities.canViewOrders) tabs.push({ id: 'orders', label: 'Lịch sử đơn' })
  const active = tabs.some((item) => item.id === tab) ? tab : (tabs[0]?.id ?? tab)

  const isManager = actor?.roles.some((role) => role === 'ADMIN' || role === 'MANAGER') ?? false

  const refresh = () => {
    detail.reload()
    receivables.reload()
    onChanged()
  }

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-foreground/35" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            returnFocus()
          }}
          className="fixed inset-y-0 right-0 z-modal flex w-full max-w-xl flex-col border-l bg-card text-card-foreground shadow-lg focus:outline-none"
        >
          <header className="flex items-start justify-between gap-3 border-b p-4">
            <div className="min-w-0 space-y-1">
              <DialogPrimitive.Title className="text-lg font-semibold tracking-tight">{customer?.name ?? 'Khách hàng'}</DialogPrimitive.Title>
              {customer ? (
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <StatusBadge status={customer.group} />
                  <span className="tabular-nums">{formatPhone(customer.phone)}</span>
                  <span>{customer.address}</span>
                </p>
              ) : null}
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng"><X className="h-4 w-4" aria-hidden="true" /></Button>
          </header>

          <div className="flex-1 overflow-y-auto p-4">
            {!customer ? (
              detail.status === 'error' ? <ErrorState error={detail.error} onRetry={detail.reload} /> : <LoadingBlock label="Đang tải thông tin khách…" />
            ) : (
              <Tabs value={active} onValueChange={(value) => onTabChange(value as DrawerTab)}>
                <TabsList aria-label="Thông tin khách hàng">
                  {tabs.map((item) => <TabsTrigger key={item.id} value={item.id}>{item.label}</TabsTrigger>)}
                </TabsList>
                {canViewDebts ? (
                  <TabsContent value="debts">
                    <DebtPanel customer={customer} receivables={receivables} canCollect={getDebtCapabilities(actor).canCollect} onCollect={setPaying} />
                  </TabsContent>
                ) : null}
                {capabilities.canViewShells ? (
                  <TabsContent value="containers"><ShellPanel customer={customer} canReturn={isManager} onReturn={setReturning} /></TabsContent>
                ) : null}
                {capabilities.canViewOrders ? <TabsContent value="orders"><HistoryPanel customer={customer} /></TabsContent> : null}
              </Tabs>
            )}
          </div>

          {paying ? (
            <RecordPaymentDialog key={paying.id} receivable={paying} actorId={actor?.id} onClose={() => setPaying(null)} onPaid={refresh} />
          ) : null}
          {returning && customer && actor ? (
            <ReturnShellsDialog
              target={returning}
              customerName={customer.name}
              viewer={{ id: actor.id, roles: actor.roles }}
              onClose={() => setReturning(null)}
              onReturned={(quantity) => {
                notify({ title: 'Đã thu hồi vỏ', description: `${quantity} vỏ, đơn ${returning.debt.orderCode}`, variant: 'success' })
                setReturning(null)
                refresh()
              }}
            />
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
