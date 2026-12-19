import { ShieldCheck } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { UnsavedChangesDialog } from '../../../shared/components/UnsavedChangesDialog'
import { env } from '../../../shared/config/env'
import { useUnsavedChangesGuard } from '../../../shared/hooks/useUnsavedChangesGuard'
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/ui'
import { CatalogsTab } from '../components/CatalogsTab'
import { DeliveryPeopleTab } from '../components/DeliveryPeopleTab'
import { ParametersTab } from '../components/ParametersTab'
import { PricesTab } from '../components/PricesTab'
import { StoreTab } from '../components/StoreTab'
import { parseTabId, SETTINGS_TABS } from '../constants'
import type { SettingsTabId } from '../types'

type DirtyMap = Record<SettingsTabId, boolean>
const CLEAN: DirtyMap = { store: false, prices: false, delivery: false, parameters: false, catalogs: false }

/**
 * WF-04 · Cài đặt (UC-26..29), chỉ ADMIN (route được bảo vệ bởi RequireRole; backend vẫn là nơi kiểm tra quyền).
 * Mỗi tab có form riêng với Lưu/Hủy. Tab đã mở được giữ nguyên (ẩn) nên đổi tab không mất dữ liệu đang sửa;
 * rời trang khi còn thay đổi chưa lưu sẽ hỏi xác nhận.
 */
export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = parseTabId(searchParams.get('tab'))
  const [visited, setVisited] = useState<ReadonlySet<SettingsTabId>>(() => new Set([activeTab]))
  const [dirty, setDirty] = useState<DirtyMap>(CLEAN)

  const dirtyHandlers = useMemo(
    () =>
      Object.fromEntries(
        SETTINGS_TABS.map(({ id }) => [id, (value: boolean) => setDirty((current) => (current[id] === value ? current : { ...current, [id]: value }))]),
      ) as Record<SettingsTabId, (value: boolean) => void>,
    [],
  )

  const anyDirty = Object.values(dirty).some(Boolean)
  const blocker = useUnsavedChangesGuard(anyDirty)

  const changeTab = useCallback(
    (value: string) => {
      const next = parseTabId(value)
      setVisited((current) => (current.has(next) ? current : new Set([...current, next])))
      setSearchParams({ tab: next }, { replace: true })
    },
    [setSearchParams],
  )

  const shouldRender = (id: SettingsTabId) => visited.has(id) || activeTab === id

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Quản trị / Cài đặt</p>
          <h1 className="text-2xl font-bold tracking-tight">Cài đặt</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Thông tin cửa hàng, bảng giá, danh sách người giao hàng và thông số vận hành. Mỗi thay đổi được máy chủ ghi nhật ký (giá trị cũ, mới, người đổi) theo BR-27.
          </p>
        </div>
        <Badge variant="outline"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Chỉ ADMIN</Badge>
      </header>

      {env.useMock ? (
        <InlineNotice variant="warning" title="Đang xem dữ liệu demo">
          Số liệu là giả định để xem giao diện. Thay đổi chỉ lưu trong bộ nhớ trình duyệt, không gửi lên máy chủ và không ghi nhật ký thật; tải lại trang sẽ về ban đầu.
        </InlineNotice>
      ) : null}

      <Tabs value={activeTab} onValueChange={changeTab}>
        <TabsList aria-label="Nhóm cài đặt">
          {SETTINGS_TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
              {dirty[tab.id] ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
                  <span className="sr-only">(có thay đổi chưa lưu)</span>
                </>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="store" forceMount hidden={activeTab !== 'store'} className="data-[state=inactive]:hidden">
          {shouldRender('store') ? <StoreTab onDirtyChange={dirtyHandlers.store} /> : null}
        </TabsContent>
        <TabsContent value="prices" forceMount hidden={activeTab !== 'prices'} className="data-[state=inactive]:hidden">
          {shouldRender('prices') ? <PricesTab /> : null}
        </TabsContent>
        <TabsContent value="delivery" forceMount hidden={activeTab !== 'delivery'} className="data-[state=inactive]:hidden">
          {shouldRender('delivery') ? <DeliveryPeopleTab /> : null}
        </TabsContent>
        <TabsContent value="parameters" forceMount hidden={activeTab !== 'parameters'} className="data-[state=inactive]:hidden">
          {shouldRender('parameters') ? <ParametersTab onDirtyChange={dirtyHandlers.parameters} /> : null}
        </TabsContent>
        <TabsContent value="catalogs" forceMount hidden={activeTab !== 'catalogs'} className="data-[state=inactive]:hidden">
          {shouldRender('catalogs') ? <CatalogsTab onDirtyChange={dirtyHandlers.catalogs} /> : null}
        </TabsContent>
      </Tabs>

      <UnsavedChangesDialog blocker={blocker} />
    </div>
  )
}
