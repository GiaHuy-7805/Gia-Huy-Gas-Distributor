import { AppstoreOutlined, FileTextOutlined, SearchOutlined, UserOutlined } from '@ant-design/icons'
import { AutoComplete, Input } from 'antd'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTE_PATHS } from '../../../shared/config/paths'

const SCOPE_TARGETS = [
  { key: 'đơn hàng', label: 'Tìm đơn hàng', path: ROUTE_PATHS.orders, icon: <FileTextOutlined /> },
  { key: 'khách hàng', label: 'Tìm khách hàng', path: ROUTE_PATHS.customers, icon: <UserOutlined /> },
  { key: 'sản phẩm', label: 'Tìm sản phẩm', path: ROUTE_PATHS.products, icon: <AppstoreOutlined /> },
] as const

/** Thanh tìm nhanh chuẩn Ant Design AutoComplete + Input. */
export function GlobalSearch({ scopes }: { scopes: readonly string[] }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const targets = SCOPE_TARGETS.filter((t) => scopes.includes(t.key))
  if (targets.length === 0) return null

  const trimmed = query.trim()
  const placeholder = `Tìm kiếm ${scopes.join(', ')}...`

  const options = trimmed
    ? targets.map((target) => ({
        value: `${target.path}?q=${encodeURIComponent(trimmed)}`,
        label: (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#1677ff' }}>{target.icon}</span>
            <span>
              {target.label}: <strong>"{trimmed}"</strong>
            </span>
          </span>
        ),
      }))
    : []

  const jumpDefault = () => {
    if (!trimmed) return
    const first = targets[0]
    if (first) navigate(`${first.path}?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <AutoComplete
      value={query}
      options={options}
      onChange={setQuery}
      onSelect={(value) => {
        navigate(String(value))
      }}
      style={{ width: '100%' }}
    >
      <Input
        allowClear
        prefix={<SearchOutlined style={{ opacity: 0.55 }} />}
        placeholder={placeholder}
        aria-label="Tìm nhanh"
        onPressEnter={jumpDefault}
      />
    </AutoComplete>
  )
}
