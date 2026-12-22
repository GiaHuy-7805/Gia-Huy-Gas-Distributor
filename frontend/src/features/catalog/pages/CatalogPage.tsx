import { ShieldAlert } from 'lucide-react'
import { useMemo } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, cn } from '../../../shared/ui'
import { RolePreviewSelect } from '../../auth/components/RolePreviewSelect'
import { usePreviewUser } from '../../auth/usePreviewUser'
import type { CatalogOutletContext } from '../hooks/useCatalogAccess'
import { getCatalogAccess } from '../permissions'

const TABS = [
  { to: ROUTE_PATHS.catalogBrands, label: 'Thương hiệu' },
  { to: ROUTE_PATHS.catalogCategories, label: 'Loại hàng' },
] as const

/**
 * Khung của `/catalog/*` (WF-05, UC-03): tiêu đề, tab theo URL, tính quyền một lần rồi truyền xuống tab.
 * Khi chưa có đăng nhập thật (B1) và đang chạy mock, cho chọn vai trò xem thử; đây KHÔNG phải đăng nhập giả.
 */
export function CatalogPage() {
  const { user, canPreview, previewRole, setPreviewRole } = usePreviewUser()
  const access = useMemo(() => getCatalogAccess(user, 'brands'), [user])
  const outletContext = useMemo<CatalogOutletContext>(() => ({ user }), [user])

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Thương hiệu, loại hàng</h1>
            {env.useMock ? <Badge variant="warning">Dữ liệu demo</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">UC-03 · Danh mục dùng khi tạo sản phẩm, nhập kho và theo dõi tồn.</p>
        </div>

        {canPreview ? <RolePreviewSelect value={previewRole} onChange={setPreviewRole} /> : null}
      </header>

      <nav aria-label="Danh mục" className="flex gap-1 border-b">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors duration-fast',
                isActive ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      {access.canView ? (
        <Outlet context={outletContext} />
      ) : (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="font-semibold">Bạn không có quyền xem thương hiệu và loại hàng</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {user === null
              ? 'Chưa có phiên đăng nhập. Đăng nhập (bước B1) để xem danh mục theo quyền của tài khoản.'
              : 'Tài khoản này không có quyền CATALOG_READ. Liên hệ chủ cửa hàng nếu cần cấp quyền.'}
          </p>
        </div>
      )}
    </div>
  )
}
