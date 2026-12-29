import { SafetyCertificateOutlined } from '@ant-design/icons'
import { Badge, Space, Tabs, Tag, Typography } from 'antd'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UnsavedChangesDialog } from '../../../shared/components/UnsavedChangesDialog'
import { useUnsavedChangesGuard } from '../../../shared/hooks/useUnsavedChangesGuard'
import { CatalogsTab } from '../components/CatalogsTab'
import { DeliveryPeopleTab } from '../components/DeliveryPeopleTab'
import { ParametersTab } from '../components/ParametersTab'
import { PricesTab } from '../components/PricesTab'
import { StoreTab } from '../components/StoreTab'
import { parseTabId, SETTINGS_TABS } from '../constants'
import type { SettingsTabId } from '../types'

type DirtyMap = Record<SettingsTabId, boolean>
const CLEAN: DirtyMap = { store: false, prices: false, delivery: false, parameters: false, catalogs: false }

/** WF-04 · Trang Cài đặt chuẩn Ant Design Pro Tabs (chỉ ADMIN). */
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
    <Space orientation="vertical" size={14} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>Cài đặt hệ thống</Typography.Title>
          <Typography.Text type="secondary">Quản trị thông tin cửa hàng, tài khoản VietQR, bảng giá, thông số và danh mục.</Typography.Text>
        </div>
        <Tag icon={<SafetyCertificateOutlined />} color="blue">Chỉ ADMIN</Tag>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={changeTab}
        items={SETTINGS_TABS.map((tab) => ({
          key: tab.id,
          label: (
            <Space size={6}>
              <span>{tab.label}</span>
              {dirty[tab.id] ? <Badge status="warning" /> : null}
            </Space>
          ),
          forceRender: shouldRender(tab.id),
          children:
            tab.id === 'store'
              ? shouldRender('store') ? <StoreTab onDirtyChange={dirtyHandlers.store} /> : null
              : tab.id === 'prices'
                ? shouldRender('prices') ? <PricesTab /> : null
                : tab.id === 'delivery'
                  ? shouldRender('delivery') ? <DeliveryPeopleTab /> : null
                  : tab.id === 'parameters'
                    ? shouldRender('parameters') ? <ParametersTab onDirtyChange={dirtyHandlers.parameters} /> : null
                    : shouldRender('catalogs') ? <CatalogsTab onDirtyChange={dirtyHandlers.catalogs} /> : null,
        }))}
      />

      <UnsavedChangesDialog blocker={blocker} />
    </Space>
  )
}
