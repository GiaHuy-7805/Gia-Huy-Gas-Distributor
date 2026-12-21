import { Plus, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Popover } from '../../../shared/components/Popover'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, buttonVariants, cn } from '../../../shared/ui'
import { RolePreviewSelect } from '../../auth/components/RolePreviewSelect'
import { usePreviewUser } from '../../auth/usePreviewUser'
import { CatalogFormDialog } from '../components/CatalogFormDialog'
import type { CatalogOutletContext } from '../hooks/useCatalogAccess'
import { getCatalogAccess, getCategoryAccess } from '../permissions'
import { brandService, categoryService } from '../services/catalogService'

const TABS = [
  { to: ROUTE_PATHS.catalogBrands, label: 'Thương hiệu' },
  { to: ROUTE_PATHS.catalogCategories, label: 'Loại hàng' },
] as const

const CREATE_OPTIONS = {
  brand: { label: 'Thương hiệu', noun: 'thương hiệu', service: brandService, withWarehouse: false, to: ROUTE_PATHS.catalogBrands },
  category: { label: 'Loại hàng', noun: 'loại hàng', service: categoryService, withWarehouse: true, to: ROUTE_PATHS.catalogCategories },
} as const

type CreateKind = keyof typeof CREATE_OPTIONS

/**
 * Khung của `/catalog/*` (WF-05, UC-03): tiêu đề, tab theo URL, tính quyền một lần rồi truyền xuống tab.
 * Khi chưa có đăng nhập thật (B1) và đang chạy mock, cho chọn vai trò xem thử; đây KHÔNG phải đăng nhập giả.
 */
export function CatalogPage() {
  const { user, canPreview, previewRole, setPreviewRole } = usePreviewUser()
  const access = useMemo(() => getCatalogAccess(user), [user])
  const categoryAccess = useMemo(() => getCategoryAccess(user), [user])
  const [creating, setCreating] = useState<CreateKind | null>(null)
  const [createdVersion, setCreatedVersion] = useState(0)
  const navigate = useNavigate()
  const outletContext = useMemo<CatalogOutletContext>(() => ({ access, categoryAccess, createdVersion }), [access, categoryAccess, createdVersion])

  const createKinds: CreateKind[] = []
  if (access.canCreate) createKinds.push('brand')
  if (categoryAccess.canCreate) createKinds.push('category')
  const option = creating && createKinds.includes(creating) ? CREATE_OPTIONS[creating] : null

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

        <div className="flex flex-wrap items-center gap-3">
          {canPreview ? <RolePreviewSelect value={previewRole} onChange={setPreviewRole} /> : null}
          {createKinds.length > 0 ? (
            <Popover
              label="Tạo thêm"
              trigger={<><Plus className="h-4 w-4" aria-hidden="true" /> Tạo thêm</>}
              triggerClassName={buttonVariants()}
              panelClassName="sm:w-48 p-1"
            >
              {({ close }) => createKinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  onClick={() => {
                    close()
                    setCreating(kind)
                  }}
                >
                  {CREATE_OPTIONS[kind].label}
                </button>
              ))}
            </Popover>
          ) : null}
        </div>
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

      {option ? (
        <CatalogFormDialog
          item={null}
          noun={option.noun}
          service={option.service}
          withWarehouse={option.withWarehouse}
          onClose={() => setCreating(null)}
          onSaved={() => {
            setCreatedVersion((version) => version + 1)
            navigate(option.to)
          }}
        />
      ) : null}
    </div>
  )
}
