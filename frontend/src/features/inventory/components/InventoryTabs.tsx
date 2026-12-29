import { HistoryOutlined, InboxOutlined, PlusSquareOutlined } from '@ant-design/icons'
import { Tabs } from 'antd'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'

interface InventoryTabsProps {
  canWrite: boolean
}

/** Điều hướng giữa 3 màn của module Kho bằng Ant Design Tabs. */
export function InventoryTabs({ canWrite }: InventoryTabsProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const items = [
    { key: ROUTE_PATHS.inventory, label: 'Tồn kho', icon: <InboxOutlined /> },
    ...(canWrite ? [{ key: ROUTE_PATHS.inventoryReceive, label: 'Nhập kho', icon: <PlusSquareOutlined /> }] : []),
    { key: ROUTE_PATHS.inventoryHistory, label: 'Lịch sử phát sinh', icon: <HistoryOutlined /> },
  ]

  const activeKey = items.find((i) => pathname === i.key)?.key ?? ROUTE_PATHS.inventory

  return <Tabs activeKey={activeKey} items={items} onChange={(key) => navigate(key)} style={{ marginBottom: 4 }} />
}
