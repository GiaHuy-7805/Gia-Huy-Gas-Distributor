import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import type {
  CustomerDetail,
  CustomerOrderLine,
  DepositItem,
  PaymentItem,
  ProductRef,
} from '../types'

/**
 * LEGACY, KHÔNG CÒN ĐƯỢC MODULE KHÁCH HÀNG / CÔNG NỢ / THÔNG BÁO DÙNG. Dữ liệu mẫu cũ (khách `demo-kh-*`, đơn có tình huống vỏ V1–V4
 * và cọc) chỉ còn được giữ vì `reports/mocks/mockReportService.ts` (Task 04B) vẫn gọi `createSeedCustomers`; 04B sẽ bỏ phụ thuộc này
 * rồi xóa file. Các kiểu `Legacy*` dưới đây là bản sao hình dạng cũ để file tiếp tục biên dịch sau khi kiểu thật đổi.
 */
export interface LegacyOrder {
  id: string
  code: string
  createdAt: string
  status: 'MOI' | 'HOAN_THANH' | 'HUY'
  shellCase: 'V1' | 'V2' | 'V3' | 'V4' | null
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  lines: readonly CustomerOrderLine[]
  deposit: number
  total: number
  paid: number
  debt: number
}
export interface LegacyDebt { id: string; orderCode: string; orderDate: string; dueDate: string; amount: number; paid: number; remaining: number }
export interface LegacyShellDebt { id: string; orderCode: string; productName: string; quantity: number; since: string; status: string; recoveredAt: string | null }
export type LegacyCustomerDetail = Omit<CustomerDetail, 'orders' | 'debts' | 'shellDebts'> & {
  orders: readonly LegacyOrder[]
  debts: readonly LegacyDebt[]
  shellDebts: readonly LegacyShellDebt[]
}

/**
 * DỮ LIỆU DEMO. Toàn bộ tên, số điện thoại, số tiền dưới đây là bịa để thử giao diện, không phải số liệu
 * của Gas Gia Huy. Mã khách có tiền tố `DEMO-`. Giá mặc định, mức cọc cũng là giả lập: số thật nằm trong
 * module Sản phẩm / Cài đặt (BR-25, BR-27) khi được làm.
 */

/** Danh mục sản phẩm tạm cho phần giá thỏa thuận. Thay bằng service Sản phẩm khi làm module Sản phẩm. */
export const MOCK_PRODUCTS: readonly ProductRef[] = [
  { id: 'demo-sp-gas-lon', name: 'Gas bình lớn', unit: 'bình', defaultPrice: 1_580_000 },
  { id: 'demo-sp-gas-nho', name: 'Gas bình nhỏ', unit: 'bình', defaultPrice: 430_000 },
  { id: 'demo-sp-gao', name: 'Gạo (bao)', unit: 'bao', defaultPrice: 395_000 },
  { id: 'demo-sp-nuoc', name: 'Nước uống (bình)', unit: 'bình', defaultPrice: 32_000 },
]

const productById = (id: string): ProductRef => {
  const product = MOCK_PRODUCTS.find((item) => item.id === id)
  if (!product) throw new Error(`Mock: thiếu sản phẩm ${id}`)
  return product
}

export const MOCK_DEPOSIT_PER_LARGE_CONTAINER = 800_000
export const MOCK_DEPOSIT_PER_SMALL_CONTAINER = 300_000

const today = todayIsoDate()
const day = (offset: number) => addDaysIso(today, offset)
const at = (offset: number, time = '09:30') => `${day(offset)}T${time}:00+07:00`

function line(productId: string, quantity: number, unitPrice?: number): CustomerOrderLine {
  const product = productById(productId)
  return { productName: product.name, quantity, unitPrice: unitPrice ?? product.defaultPrice }
}

function order(
  index: number,
  offset: number,
  lines: CustomerOrderLine[],
  options: Partial<Pick<LegacyOrder, 'status' | 'shellCase' | 'deliveryType' | 'deposit'>> & { paid?: number } = {},
): LegacyOrder {
  const goods = lines.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  const deposit = options.deposit ?? 0
  const total = goods + deposit
  const status = options.status ?? 'HOAN_THANH'
  const paid = status === 'HUY' ? 0 : (options.paid ?? total)
  return {
    id: `demo-dh-${index}`,
    code: `DEMO-DH-${String(index).padStart(4, '0')}`,
    createdAt: at(offset),
    status,
    shellCase: options.shellCase ?? null,
    deliveryType: options.deliveryType ?? 'TAI_CUA_HANG',
    lines,
    deposit,
    total,
    paid,
    debt: status === 'HUY' ? 0 : total - paid,
  }
}

function debt(id: string, orderCode: string, orderOffset: number, dueOffset: number, amount: number, paid = 0): LegacyDebt {
  return { id, orderCode, orderDate: day(orderOffset), dueDate: day(dueOffset), amount, paid, remaining: amount - paid }
}

function payment(id: string, offset: number, amount: number, method: string, appliedTo: string): PaymentItem {
  return { id, paidAt: at(offset, '15:10'), amount, method, appliedTo, receivedBy: 'Nhân viên demo' }
}

function shellDebt(id: string, orderCode: string, quantity: number, sinceOffset: number, status = 'CHUA_THU_HOI', recoveredOffset: number | null = null): LegacyShellDebt {
  return {
    id,
    orderCode,
    productName: 'Gas bình lớn',
    quantity,
    since: day(sinceOffset),
    status,
    recoveredAt: recoveredOffset === null ? null : day(recoveredOffset),
  }
}

function deposit(id: string, label: string, quantity: number, amount: number, paidOffset: number, refundedOffset: number | null = null): DepositItem {
  return {
    id,
    containerLabel: label,
    quantity,
    amount,
    paidAt: at(paidOffset),
    status: refundedOffset === null ? 'DANG_GIU' : 'DA_HOAN',
    refundedAt: refundedOffset === null ? null : at(refundedOffset),
  }
}

type DetailBase = Pick<LegacyCustomerDetail, 'id' | 'code' | 'name' | 'group' | 'phone'>
  & Partial<Omit<LegacyCustomerDetail, 'id' | 'code' | 'name' | 'group' | 'phone' | 'totalDebt' | 'overdueDebt' | 'shellBorrowedCount' | 'depositHeld' | 'isDemo'>>

/** Tổng hợp từ chi tiết để danh sách và trang chi tiết luôn khớp nhau. */
export function buildDetail(base: DetailBase): LegacyCustomerDetail {
  const debts = base.debts ?? []
  const shellDebts = base.shellDebts ?? []
  const deposits = base.deposits ?? []
  return {
    contactPerson: '',
    address: '',
    note: '',
    status: 'HOAT_DONG',
    credit: { allowCredit: false, creditLimit: 0, collectionPeriodDays: null, paymentDueDays: null },
    createdAt: at(-120),
    updatedAt: at(-3),
    shellDeclaration: null,
    orders: [],
    payments: [],
    agreedPrices: [],
    ...base,
    debts,
    shellDebts,
    deposits,
    totalDebt: debts.reduce((sum, item) => sum + item.remaining, 0),
    overdueDebt: debts.filter((item) => item.dueDate < today).reduce((sum, item) => sum + item.remaining, 0),
    shellBorrowedCount: shellDebts.filter((item) => item.status === 'CHUA_THU_HOI').reduce((sum, item) => sum + item.quantity, 0),
    depositHeld: deposits.filter((item) => item.status === 'DANG_GIU').reduce((sum, item) => sum + item.amount, 0),
    isDemo: true,
  }
}

function seedCustomers(): LegacyCustomerDetail[] {
  const gasLon = productById('demo-sp-gas-lon')
  const gasNho = productById('demo-sp-gas-nho')
  const gao = productById('demo-sp-gao')

  const customers: LegacyCustomerDetail[] = [
    // LE · cho nợ theo kỳ, đang mượn 1 vỏ (V2), nợ chưa đến hạn
    buildDetail({
      id: 'demo-kh-001', code: 'DEMO-0001', name: 'Hộ gia đình Demo 01', group: 'LE', phone: '0900000001',
      address: '12 Đường Mẫu, Phường Demo', note: 'Khách quen, hay lấy gas cuối tuần.',
      credit: { allowCredit: true, creditLimit: 3_000_000, collectionPeriodDays: 30, paymentDueDays: null },
      shellDeclaration: { status: 'CO_CHUA_MANG', quantity: 1, condition: null, inspected: false, note: 'Còn 1 vỏ ở nhà người thân, hẹn mang lên.' },
      orders: [
        order(1, -6, [line('demo-sp-gas-lon', 1)], { shellCase: 'V2', deliveryType: 'GIAO_TAN_NOI', paid: 0 }),
        order(2, -40, [line('demo-sp-gas-lon', 1)], { shellCase: 'V1', paid: 1_580_000 }),
      ],
      debts: [debt('demo-no-001', 'DEMO-DH-0001', -6, 24, 1_580_000)],
      payments: [payment('demo-tt-001', -40, 1_580_000, 'Tiền mặt', 'DEMO-DH-0002')],
      shellDebts: [shellDebt('demo-vo-001', 'DEMO-DH-0001', 1, -6)],
    }),
    // LE · không cho nợ, khách mới V3 có cọc
    buildDetail({
      id: 'demo-kh-002', code: 'DEMO-0002', name: 'Hộ gia đình Demo 02', group: 'LE', phone: '0900000002',
      address: '45 Hẻm Thử, Phường Demo',
      shellDeclaration: { status: 'KHONG_CO', quantity: 0, condition: null, inspected: false, note: '' },
      orders: [order(3, -15, [line('demo-sp-gas-lon', 1)], { shellCase: 'V3', deposit: MOCK_DEPOSIT_PER_LARGE_CONTAINER })],
      payments: [payment('demo-tt-002', -15, 1_580_000 + MOCK_DEPOSIT_PER_LARGE_CONTAINER, 'Chuyển khoản', 'DEMO-DH-0003')],
      deposits: [deposit('demo-coc-001', 'Vỏ bình lớn', 1, MOCK_DEPOSIT_PER_LARGE_CONTAINER, -15)],
    }),
    // LE · nợ quá hạn kỳ, mượn 2 vỏ
    buildDetail({
      id: 'demo-kh-003', code: 'DEMO-0003', name: 'Hộ gia đình Demo 03', group: 'LE', phone: '0900000003',
      address: '7 Ngõ Mẫu, Phường Demo', note: 'Đã nhắc nợ 1 lần.',
      credit: { allowCredit: true, creditLimit: 2_000_000, collectionPeriodDays: 15, paymentDueDays: null },
      orders: [
        order(4, -28, [line('demo-sp-gas-lon', 1)], { shellCase: 'V2', paid: 500_000 }),
        order(5, -20, [line('demo-sp-gas-nho', 1)], { shellCase: 'V2', paid: 0 }),
      ],
      debts: [debt('demo-no-002', 'DEMO-DH-0004, DEMO-DH-0005', -28, -5, 2_010_000, 500_000)],
      payments: [payment('demo-tt-003', -10, 500_000, 'Tiền mặt', 'Kỳ thu nợ gần nhất (thanh toán một phần)')],
      shellDebts: [shellDebt('demo-vo-002', 'DEMO-DH-0004', 1, -28), shellDebt('demo-vo-003', 'DEMO-DH-0005', 1, -20)],
    }),
    // QUAN · giá thỏa thuận, nợ theo đơn có đơn quá hạn, đang mượn vỏ
    buildDetail({
      id: 'demo-kh-004', code: 'DEMO-0004', name: 'Quán cơm Demo – Bếp Nhà', group: 'QUAN', phone: '0900000004',
      contactPerson: 'Chị Demo', address: '88 Phố Ẩm Thực Mẫu, Phường Demo', note: 'Lấy gas lớn 3–4 bình/tuần, giao tận nơi.',
      credit: { allowCredit: true, creditLimit: 20_000_000, collectionPeriodDays: null, paymentDueDays: 7 },
      orders: [
        order(6, -3, [line('demo-sp-gas-lon', 3, 1_480_000)], { shellCase: 'V1', deliveryType: 'GIAO_TAN_NOI', paid: 0 }),
        order(7, -12, [line('demo-sp-gas-lon', 4, 1_480_000)], { shellCase: 'V1', deliveryType: 'GIAO_TAN_NOI', paid: 3_000_000 }),
        order(8, -50, [line('demo-sp-gas-lon', 4, 1_500_000)], { shellCase: 'V1', deliveryType: 'GIAO_TAN_NOI' }),
        order(9, -70, [line('demo-sp-gas-lon', 2, 1_580_000)], { shellCase: 'V1', status: 'HUY' }),
      ],
      debts: [
        debt('demo-no-003', 'DEMO-DH-0006', -3, 4, 4_440_000),
        debt('demo-no-004', 'DEMO-DH-0007', -12, -5, 5_920_000, 3_000_000),
      ],
      payments: [
        payment('demo-tt-004', -8, 3_000_000, 'Chuyển khoản', 'DEMO-DH-0007'),
        payment('demo-tt-005', -45, 6_000_000, 'Chuyển khoản', 'DEMO-DH-0008'),
      ],
      shellDebts: [
        shellDebt('demo-vo-004', 'DEMO-DH-0006', 2, -3),
        shellDebt('demo-vo-005', 'DEMO-DH-0008', 1, -50, 'DA_THU_HOI', -44),
      ],
      agreedPrices: [
        { id: 'demo-gtt-001', productId: gasLon.id, productName: gasLon.name, unit: gasLon.unit, defaultPrice: gasLon.defaultPrice, mode: 'GIA_CO_DINH', value: 1_480_000, note: 'Thỏa thuận mua đều 3–4 bình/tuần.', startDate: day(-30), endDate: null, createdAt: at(-30), createdBy: 'Chủ cửa hàng (demo)' },
        { id: 'demo-gtt-002', productId: gasLon.id, productName: gasLon.name, unit: gasLon.unit, defaultPrice: gasLon.defaultPrice, mode: 'GIA_CO_DINH', value: 1_500_000, note: 'Mức giá cũ trước khi điều chỉnh.', startDate: day(-100), endDate: day(-31), createdAt: at(-100), createdBy: 'Chủ cửa hàng (demo)' },
        { id: 'demo-gtt-003', productId: gao.id, productName: gao.name, unit: gao.unit, defaultPrice: gao.defaultPrice, mode: 'GIAM_THEO_DON_VI', value: 15_000, note: 'Giảm cho đơn gạo.', startDate: day(-10), endDate: day(80), createdAt: at(-10), createdBy: 'Chủ cửa hàng (demo)' },
      ],
    }),
    // QUAN · không cho nợ, trả tiền ngay, giá thỏa thuận sắp có hiệu lực
    buildDetail({
      id: 'demo-kh-005', code: 'DEMO-0005', name: 'Quán phở Demo 5', group: 'QUAN', phone: '0900000005',
      contactPerson: 'Anh Demo', address: '3 Đường Mẫu Nhỏ, Phường Demo',
      orders: [order(10, -2, [line('demo-sp-gas-nho', 2)], { shellCase: 'V1' })],
      payments: [payment('demo-tt-006', -2, 860_000, 'Tiền mặt', 'DEMO-DH-0010')],
      agreedPrices: [
        { id: 'demo-gtt-004', productId: gasNho.id, productName: gasNho.name, unit: gasNho.unit, defaultPrice: gasNho.defaultPrice, mode: 'GIAM_THEO_DON_VI', value: 20_000, note: 'Áp dụng từ tuần sau.', startDate: day(5), endDate: null, createdAt: at(-1), createdBy: 'Chủ cửa hàng (demo)' },
      ],
    }),
    // QUAN · nợ vượt hạn mức (đã được duyệt), đang giữ cọc
    buildDetail({
      id: 'demo-kh-006', code: 'DEMO-0006', name: 'Nhà hàng Demo Sáu', group: 'QUAN', phone: '0900000006',
      contactPerson: 'Quản lý Demo', address: '99 Đại lộ Mẫu, Phường Demo', note: 'Nợ vượt hạn mức đã được duyệt riêng; cần theo dõi.',
      credit: { allowCredit: true, creditLimit: 10_000_000, collectionPeriodDays: null, paymentDueDays: 10 },
      orders: [order(11, -9, [line('demo-sp-gas-lon', 8)], { shellCase: 'V3', deposit: MOCK_DEPOSIT_PER_LARGE_CONTAINER * 2, paid: 0, deliveryType: 'GIAO_TAN_NOI' })],
      debts: [debt('demo-no-005', 'DEMO-DH-0011', -9, 1, 12_640_000 + 1_600_000)],
      deposits: [deposit('demo-coc-002', 'Vỏ bình lớn', 2, MOCK_DEPOSIT_PER_LARGE_CONTAINER * 2, -9)],
    }),
    // LE · ngừng giao dịch, cọc đã hoàn
    buildDetail({
      id: 'demo-kh-007', code: 'DEMO-0007', name: 'Hộ gia đình Demo 07 (đã chuyển đi)', group: 'LE', phone: '0900000007', status: 'NGUNG',
      note: 'Khách chuyển nơi ở, ngừng mua. Hồ sơ giữ nguyên để tra cứu lịch sử.',
      orders: [order(12, -200, [line('demo-sp-gas-nho', 1)], { shellCase: 'V3', deposit: MOCK_DEPOSIT_PER_SMALL_CONTAINER })],
      deposits: [deposit('demo-coc-003', 'Vỏ bình nhỏ', 1, MOCK_DEPOSIT_PER_SMALL_CONTAINER, -200, -90)],
    }),
  ]

  // Thêm khách đơn giản để thử phân trang và tìm kiếm.
  for (let index = 8; index <= 16; index += 1) {
    const code = String(index).padStart(4, '0')
    const isShop = index % 3 === 0
    customers.push(
      buildDetail({
        id: `demo-kh-${String(index).padStart(3, '0')}`,
        code: `DEMO-${code}`,
        name: isShop ? `Quán ăn Demo ${index}` : `Hộ gia đình Demo ${String(index).padStart(2, '0')}`,
        group: isShop ? 'QUAN' : 'LE',
        phone: `09000000${String(index).padStart(2, '0')}`,
        address: `${index} Đường Mẫu, Phường Demo`,
        orders: [order(20 + index, -(index * 3), [line('demo-sp-gas-nho', 1)], { shellCase: 'V1' })],
      }),
    )
  }

  return customers
}

export function createSeedCustomers(): LegacyCustomerDetail[] {
  return seedCustomers()
}
