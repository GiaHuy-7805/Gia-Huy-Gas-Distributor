import {
  BarChart3,
  ClipboardList,
  Container,
  LayoutDashboard,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  Tags,
  UserCog,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { can } from '../features/auth/permissions'
import type { AuthUser, Role } from '../features/auth/types'
import { ROUTE_PATHS } from '../shared/config/paths'

export type RouteGroup =
  | 'Tổng quan'
  | 'Bán hàng'
  | 'Khách hàng & công nợ'
  | 'Hàng hóa & kho'
  | 'Báo cáo & quản trị'

/** Vị trí hiển thị trong khung ứng dụng: menu bên trái (`sidebar`) hoặc thanh trên (`header`). */
export type RouteNav = 'sidebar' | 'header'

export interface ModuleRoute {
  path: string
  title: string
  group: RouteGroup
  /** Nơi xuất hiện trong điều hướng. */
  nav: RouteNav
  /** Biểu tượng ở menu/thanh trên. */
  icon: LucideIcon
  /** Tên riêng theo vai trò (ví dụ SHIPPER thấy `Đơn giao của tôi`); không khai báo thì dùng `title`. */
  titleByRole?: Partial<Record<Role, string>>
  /** Vai trò được vào trang (nguồn: docs/01-nghiep-vu/Danh sach man hinh, mục 1). */
  roles: readonly Role[]
  /** Và (nếu khai báo) phải có một trong các mã quyền này. */
  permissions?: readonly string[]
  /** Mã wireframe theo docs/01-nghiep-vu/Danh sach man hinh. `—` nếu chưa có mã riêng. */
  screenCode: string
  useCases: string
  description: string
}

const ALL: readonly Role[] = ['ADMIN', 'MANAGER', 'STAFF', 'SHIPPER']
const SALES: readonly Role[] = ['ADMIN', 'MANAGER', 'STAFF']
const MANAGEMENT: readonly Role[] = ['ADMIN', 'MANAGER']
/** Công nợ: SHIPPER vào được nhưng chỉ thu tiền đơn giao cho mình (không xem công nợ toàn cửa hàng). */
const DEBT_COLLECTORS: readonly Role[] = ['ADMIN', 'MANAGER', 'STAFF', 'SHIPPER']
const ADMIN_ONLY: readonly Role[] = ['ADMIN']

/**
 * Nguồn duy nhất cho phân quyền theo trang và menu. Các trang dùng chung nhiều vai trò
 * (SHIPPER chỉ thấy dữ liệu của mình, STAFF chỉ xem ở Sản phẩm/Kho) sẽ giới hạn thêm
 * ở cấp thao tác khi làm từng module; backend vẫn là nơi kiểm tra cuối cùng.
 */
export const MODULE_ROUTES: readonly ModuleRoute[] = [
  { path: ROUTE_PATHS.dashboard, title: 'Trang chủ', group: 'Tổng quan', nav: 'sidebar', icon: LayoutDashboard, roles: ALL, screenCode: 'WF-03', useCases: 'UC-18, UC-20, UC-21, UC-25', description: 'Tổng quan theo vai trò: ADMIN/MANAGER đầy đủ, STAFF rút gọn, SHIPPER chỉ đơn giao trong ngày.' },
  { path: ROUTE_PATHS.orderCreate, title: 'Tạo đơn mới', group: 'Bán hàng', nav: 'sidebar', icon: ShoppingCart, roles: SALES, screenCode: 'WF-09', useCases: 'UC-09, UC-10, UC-12, UC-13', description: 'Chọn khách, thêm hàng, chọn tình huống vỏ V1–V4, tự áp giá, chọn người giao, thanh toán hoặc ghi nợ.' },
  { path: ROUTE_PATHS.orders, title: 'Danh sách đơn', group: 'Bán hàng', nav: 'sidebar', icon: ClipboardList, titleByRole: { SHIPPER: 'Đơn của tôi' }, roles: ALL, screenCode: 'WF-10', useCases: 'UC-13, UC-19, UC-25', description: 'Danh sách và chi tiết đơn; hủy đơn có lý do. SHIPPER chỉ thấy đơn của mình.' },
  { path: ROUTE_PATHS.invoices, title: 'Hóa đơn', group: 'Bán hàng', nav: 'sidebar', icon: ReceiptText, roles: ALL, permissions: ['INVOICE_READ'], screenCode: '—', useCases: '—', description: 'Danh sách, chi tiết và in hóa đơn.' },
  { path: ROUTE_PATHS.customers, title: 'Khách hàng', group: 'Khách hàng & công nợ', nav: 'sidebar', icon: Users, roles: SALES, screenCode: 'WF-07', useCases: 'UC-05, UC-06', description: 'Nhóm LE/QUAN, hạn mức nợ, kỳ thu nợ, giá thỏa thuận theo sản phẩm, vỏ đang mượn, tiền cọc.' },
  { path: ROUTE_PATHS.debts, title: 'Công nợ', group: 'Khách hàng & công nợ', nav: 'sidebar', icon: Wallet, roles: DEBT_COLLECTORS, screenCode: 'WF-12', useCases: 'UC-16, UC-17, UC-18', description: 'Thu nợ theo kỳ (khách lẻ), theo đơn (khách quán) và danh sách nợ đến hạn.' },
  { path: ROUTE_PATHS.products, title: 'Sản phẩm', group: 'Hàng hóa & kho', nav: 'sidebar', icon: Package, roles: SALES, screenCode: 'WF-06', useCases: 'UC-04', description: 'Cờ "có vỏ", giá mặc định, mức tồn tối thiểu. STAFF chỉ xem.' },
  { path: ROUTE_PATHS.catalog, title: 'Thương hiệu, loại hàng', group: 'Hàng hóa & kho', nav: 'sidebar', icon: Tags, roles: SALES, screenCode: 'WF-05', useCases: 'UC-03', description: 'CRUD thương hiệu và loại hàng. STAFF chỉ xem.' },
  { path: ROUTE_PATHS.inventory, title: 'Kho', group: 'Hàng hóa & kho', nav: 'sidebar', icon: Warehouse, roles: SALES, screenCode: 'WF-08', useCases: 'UC-07, UC-08', description: 'Nhập kho, tồn bình đầy và vỏ rỗng, lịch sử phát sinh. STAFF chỉ xem.' },
  { path: ROUTE_PATHS.containers, title: 'Vỏ bình', group: 'Hàng hóa & kho', nav: 'sidebar', icon: Container, roles: ALL, screenCode: 'WF-11', useCases: 'UC-14, UC-15, UC-24', description: 'Vỏ đang mượn, thu hồi vỏ, hoàn cọc, danh mục trạng thái vỏ.' },
  { path: ROUTE_PATHS.reports, title: 'Báo cáo', group: 'Báo cáo & quản trị', nav: 'sidebar', icon: BarChart3, roles: MANAGEMENT, screenCode: 'WF-14', useCases: 'UC-20, UC-21, UC-23', description: 'Doanh thu ngày/tuần/tháng so sánh kỳ trước; báo cáo tồn kho.' },
  { path: ROUTE_PATHS.users, title: 'Người dùng', group: 'Báo cáo & quản trị', nav: 'sidebar', icon: UserCog, roles: MANAGEMENT, permissions: ['USER_READ'], screenCode: 'WF-04a', useCases: 'UC-02, UC-26', description: 'Gán vai trò, khóa/mở tài khoản, nhân viên vào làm và nghỉ việc.' },
  { path: ROUTE_PATHS.auditLog, title: 'Nhật ký', group: 'Báo cáo & quản trị', nav: 'sidebar', icon: ScrollText, roles: ADMIN_ONLY, screenCode: 'WF-15', useCases: 'UC-22', description: 'Lọc nhật ký thao tác theo người, thao tác, thời gian.' },
  { path: ROUTE_PATHS.settings, title: 'Cài đặt', group: 'Báo cáo & quản trị', nav: 'header', icon: Settings, roles: ADMIN_ONLY, screenCode: 'WF-04', useCases: 'UC-26, UC-27, UC-28, UC-29', description: 'Tab Cửa hàng, Bảng giá, Nhân viên, Thông số, Danh mục.' },
]

export function canAccessRoute(user: AuthUser | null, route: ModuleRoute): boolean {
  return can(user, route)
}