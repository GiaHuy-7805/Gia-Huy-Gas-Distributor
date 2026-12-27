import { CheckCircle2, Plus, RefreshCw, Search, ShieldAlert, TriangleAlert, Truck, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { env } from '../../../shared/config/env'
import {
  Button,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toast,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  cn,
} from '../../../shared/ui'
import { hasPermission } from '../../auth/permissions'
import { ROLE_LABELS, ROLES } from '../../auth/types'
import { useAuth } from '../../auth/useAuth'
import { DeliveryPeopleTab } from '../../settings/components/DeliveryPeopleTab'
import { StaffActionDialog, type StaffAction } from '../components/StaffActionDialog'
import { StaffFormDialog } from '../components/StaffFormDialog'
import { StaffTable } from '../components/StaffTable'
import { useStaffList } from '../hooks/useStaffList'
import { useStaffViewer } from '../hooks/useStaffViewer'
import type { AccountFilter, EmploymentFilter, RoleFilter, StaffListQuery, StaffUser } from '../types'

const PAGE_SIZE = 10

const EMPLOYMENT_TABS: readonly { value: EmploymentFilter; label: string }[] = [
  { value: 'DANG_LAM', label: 'Đang làm' },
  { value: 'DA_NGHI', label: 'Đã nghỉ' },
  { value: 'ALL', label: 'Tất cả' },
]

interface ToastMessage {
  id: number
  title: string
  description: string
}

type FormTarget = { staff: StaffUser | null } | null

/** WF-04a · UC-02, UC-26, BR-26 — Người dùng và hồ sơ nhân viên. */
export function UsersPage() {
  const { user: authUser } = useAuth()
  const viewer = useStaffViewer()
  const [params, setParams] = useSearchParams()
  const activeTab = params.get('tab') === 'delivery' ? 'delivery' : 'accounts'
  const canWriteDelivery = Boolean(authUser && hasPermission(authUser, 'DELIVERY_PERSON_WRITE'))

  const setTab = (next: string) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev)
        if (next === 'accounts') copy.delete('tab')
        else copy.set('tab', next)
        return copy
      },
      { replace: true },
    )

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [employment, setEmployment] = useState<EmploymentFilter>('DANG_LAM')
  const [role, setRole] = useState<RoleFilter>('ALL')
  const [account, setAccount] = useState<AccountFilter>('ALL')
  const [page, setPage] = useState(1)

  const [formTarget, setFormTarget] = useState<FormTarget>(null)
  const [action, setAction] = useState<StaffAction | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const staleRef = useRef(false)

  useEffect(() => {
    if (searchInput === search) return
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput, search])

  const query = useMemo<StaffListQuery>(
    () => ({ search, employment, role, account, page, pageSize: PAGE_SIZE }),
    [search, employment, role, account, page],
  )
  const list = useStaffList(query, { enabled: viewer.canRead, scope: viewer.id ?? 'none' })
  const { data, status, error, reload } = list

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Sau khi xóa dòng cuối của trang cuối (ví dụ lọc lại), lùi về trang còn dữ liệu.
  useEffect(() => {
    if (status === 'ready' && page > pageCount) setPage(pageCount)
  }, [status, page, pageCount])

  const hasExtraFilters = search !== '' || role !== 'ALL' || account !== 'ALL'

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setRole('ALL')
    setAccount('ALL')
    setEmployment('ALL')
    setPage(1)
  }

  const showToast = (title: string, description: string) =>
    setToast({ id: Date.now(), title, description })

  const closeDialogs = () => {
    setFormTarget(null)
    setAction(null)
    if (staleRef.current) {
      staleRef.current = false
      reload()
    }
  }

  const handleDone = (title: string, description: string) => {
    setFormTarget(null)
    setAction(null)
    staleRef.current = false
    showToast(title, description)
    reload()
  }

  const isInitialLoading = status === 'loading' || (status === 'idle' && viewer.canRead)
  const isRefreshing = status === 'refreshing'
  const showError = status === 'error' && !data
  const isEmptyAll = status === 'ready' && total === 0

  return (
    <ToastProvider swipeDirection="right">
      <div className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Users className="h-6 w-6 text-primary" aria-hidden="true" />
              Người dùng và nhân viên
            </h1>
            <p className="text-sm text-muted-foreground">
              Quản lý tài khoản đăng nhập (ADMIN / MANAGER) và danh bạ người giao hàng của đại lý.
            </p>
          </div>
          {activeTab === 'accounts' && viewer.canWrite ? (
            <Button onClick={() => setFormTarget({ staff: null })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm nhân viên
            </Button>
          ) : null}
        </header>

        {env.useMock && viewer.isPreview ? (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {viewer.isPreview ? (
              <div className="flex items-center gap-2 text-foreground">
                <span className="text-xs font-semibold">Xem thử với tư cách</span>
                <Select value={viewer.previewId} onValueChange={viewer.setPreviewId}>
                  <SelectTrigger aria-label="Xem thử với tư cách" className="h-9 w-56 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {viewer.previewOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>
        ) : null}

        {!viewer.canRead ? (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <ShieldAlert className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-lg font-semibold">
              {viewer.id === null ? 'Chưa có phiên đăng nhập' : 'Bạn không có quyền xem trang này'}
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              {viewer.id === null
                ? 'Vui lòng đăng nhập để tiếp tục.'
                : 'Tài khoản của bạn chưa được cấp quyền xem người dùng. Liên hệ chủ cửa hàng nếu cần.'}
            </p>
          </Card>
        ) : (
          <Tabs value={activeTab} onValueChange={setTab}>
            <TabsList aria-label="Phân nhóm nhân sự">
              <TabsTrigger value="accounts">
                <Users className="h-4 w-4" aria-hidden="true" /> Tài khoản quản trị ({data?.counts.ALL ?? '…'})
              </TabsTrigger>
              <TabsTrigger value="delivery">
                <Truck className="h-4 w-4" aria-hidden="true" /> Người giao hàng
              </TabsTrigger>
            </TabsList>

            <TabsContent value="accounts" className="space-y-3">
              <Card className="overflow-hidden">
            <div className="space-y-3 border-b p-4">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo trạng thái làm việc">
                {EMPLOYMENT_TABS.map((tab) => {
                  const active = employment === tab.value
                  const count = data?.counts[tab.value]
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => { setEmployment(tab.value); setPage(1) }}
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted',
                      )}
                    >
                      {tab.label}{count === undefined ? '' : ` (${count})`}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-56 flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="search"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Tìm theo tên, tài khoản, số điện thoại"
                    aria-label="Tìm nhân viên"
                    className="pl-9"
                  />
                </div>
                <Select value={role} onValueChange={(value) => { setRole(value as RoleFilter); setPage(1) }}>
                  <SelectTrigger aria-label="Lọc theo vai trò" className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Mọi vai trò</SelectItem>
                    {ROLES.map((value) => (
                      <SelectItem key={value} value={value}>{ROLE_LABELS[value]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={account} onValueChange={(value) => { setAccount(value as AccountFilter); setPage(1) }}>
                  <SelectTrigger aria-label="Lọc theo tài khoản" className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Mọi tài khoản</SelectItem>
                    <SelectItem value="ACTIVE">Đang hoạt động</SelectItem>
                    <SelectItem value="LOCKED">Đã khóa</SelectItem>
                  </SelectContent>
                </Select>
                {hasExtraFilters ? (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    <X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc
                  </Button>
                ) : null}
                <Button variant="outline" size="sm" className="ml-auto" onClick={reload} disabled={isInitialLoading || isRefreshing}>
                  <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} aria-hidden="true" /> Tải lại
                </Button>
              </div>
            </div>

            {isInitialLoading ? (
              <div role="status" aria-live="polite" className="space-y-3 p-4">
                <span className="sr-only">Đang tải danh sách nhân viên…</span>
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={index} className="h-12 animate-pulse rounded-md bg-muted" />
                ))}
              </div>
            ) : null}

            {showError ? (
              <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
                <TriangleAlert className="h-8 w-8 text-destructive" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Không tải được danh sách</h2>
                <p className="max-w-md text-sm text-muted-foreground">{getErrorMessage(error)}</p>
                <Button variant="outline" onClick={reload}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
                </Button>
              </div>
            ) : null}

            {status === 'error' && data ? (
              <div role="alert" className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">
                <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{getErrorMessage(error)}</span>
                <Button variant="ghost" size="sm" onClick={reload}>Thử lại</Button>
              </div>
            ) : null}

            {isEmptyAll ? (
              <div className="flex flex-col items-center gap-3 p-10 text-center">
                <Users className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                {data && data.counts.ALL === 0 && !hasExtraFilters ? (
                  <>
                    <h2 className="text-lg font-semibold">Chưa có nhân viên nào</h2>
                    <p className="max-w-md text-sm text-muted-foreground">Thêm nhân viên đầu tiên để cấp tài khoản đăng nhập.</p>
                    {viewer.canWrite ? (
                      <Button onClick={() => setFormTarget({ staff: null })}><Plus className="h-4 w-4" aria-hidden="true" /> Thêm nhân viên</Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold">Không có kết quả phù hợp</h2>
                    <p className="max-w-md text-sm text-muted-foreground">Thử đổi tab trạng thái hoặc xóa bộ lọc để xem toàn bộ nhân viên.</p>
                    <Button variant="outline" onClick={clearFilters}><X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc</Button>
                  </>
                )}
              </div>
            ) : null}

            {items.length > 0 ? (
              <div className={cn('transition-opacity duration-fast', isRefreshing && 'opacity-60')} aria-busy={isRefreshing}>
                <StaffTable
                  items={items}
                  startIndex={(page - 1) * PAGE_SIZE}
                  viewerId={viewer.id}
                  canWrite={viewer.canWrite}
                  onEdit={(staff) => setFormTarget({ staff })}
                  onAction={setAction}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
                  <span>
                    Hiển thị {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + items.length} / {total} nhân viên
                  </span>
                  {pageCount > 1 ? (
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
                      <span aria-live="polite">Trang {page}/{pageCount}</span>
                      <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Sau</Button>
                    </div>
                  ) : null}
                </div>
              </div>
                ) : null}
              </Card>

              <p className="text-xs text-muted-foreground">
                Luôn phải còn ít nhất một chủ cửa hàng (ADMIN) đang hoạt động.
              </p>
            </TabsContent>

            <TabsContent value="delivery" className="space-y-3">
              <DeliveryPeopleTab canWrite={canWriteDelivery} />
              <p className="text-xs text-muted-foreground">
                Người giao hàng là danh bạ dùng để phân công trên đơn giao tận nơi và đối soát cuối ngày (không cần tài khoản đăng nhập).
              </p>
            </TabsContent>
          </Tabs>
        )}
      </div>

      {formTarget ? (
        <StaffFormDialog
          key={formTarget.staff?.id ?? 'new'}
          staff={formTarget.staff}
          onClose={closeDialogs}
          onConflict={() => { staleRef.current = true }}
          onSaved={(_saved, message) => handleDone('Đã lưu', message)}
        />
      ) : null}

      {action ? (
        <StaffActionDialog
          key={`${action.kind}-${action.staff.id}`}
          action={action}
          onClose={closeDialogs}
          onConflict={() => { staleRef.current = true }}
          onDone={(message) => handleDone('Đã thực hiện', message)}
        />
      ) : null}

      {toast ? (
        <Toast key={toast.id} open onOpenChange={(open) => { if (!open) setToast(null) }} duration={6000}>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <div>
              <ToastTitle className="text-sm font-semibold">{toast.title}</ToastTitle>
              <ToastDescription className="mt-1 text-xs text-muted-foreground">{toast.description}</ToastDescription>
            </div>
          </div>
        </Toast>
      ) : null}
      <ToastViewport />
    </ToastProvider>
  )
}
