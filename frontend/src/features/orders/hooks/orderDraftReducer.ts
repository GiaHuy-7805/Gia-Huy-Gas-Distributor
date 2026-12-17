import { MAX_LINE_QUANTITY } from '../lib/calculator'
import { DEFECTIVE_CONTAINER_NOTE, NOT_BROUGHT_CONTAINER_NOTE } from '../lib/situations'
import type {
  ContainerSituation,
  CreditApproval,
  Customer,
  CustomerContainerCondition,
  DeliveryMode,
  DraftLine,
  PaymentInput,
  Product,
} from '../types'

export interface OrderDraftState {
  customer: Customer | null
  lines: readonly DraftLine[]
  deliveryMode: DeliveryMode
  shipperId: string | null
  /** `null` = dùng hình thức đầu tiên trong danh mục. */
  paymentMethodCode: string | null
  payment: PaymentInput
  creditApproval: CreditApproval | null
}

export const initialDraft: OrderDraftState = {
  customer: null,
  lines: [],
  deliveryMode: 'PICKUP',
  shipperId: null,
  paymentMethodCode: null,
  payment: { mode: 'FULL' },
  creditApproval: null,
}

export type OrderDraftAction =
  | { type: 'SET_CUSTOMER'; customer: Customer }
  | { type: 'CLEAR_CUSTOMER' }
  | { type: 'ADD_PRODUCT'; product: Product; situation: ContainerSituation | null; key: string }
  | { type: 'SET_QUANTITY'; key: string; quantity: number }
  | { type: 'SET_SITUATION'; key: string; situation: ContainerSituation }
  | { type: 'SET_CUSTOMER_CONTAINER'; key: string; condition: CustomerContainerCondition }
  | { type: 'CONVERT_UNACCEPTED_CONTAINER'; key: string; to: 'V2' | 'V3' }
  | { type: 'SET_NOTE'; key: string; note: string }
  | { type: 'SPLIT_LINE'; key: string; newKey: string }
  | { type: 'REMOVE_LINE'; key: string }
  | { type: 'SET_DELIVERY_MODE'; mode: DeliveryMode }
  | { type: 'SET_SHIPPER'; shipperId: string | null }
  | { type: 'SET_PAYMENT_METHOD'; code: string }
  | { type: 'SET_PAYMENT'; payment: PaymentInput }
  | { type: 'SET_CREDIT_APPROVAL'; approval: CreditApproval | null }
  | { type: 'REFRESH_SNAPSHOTS'; products: readonly Product[]; customer: Customer | null }
  | { type: 'RESET' }

const updateLine = (lines: readonly DraftLine[], key: string, change: (line: DraftLine) => DraftLine) =>
  lines.map((line) => (line.key === key ? change(line) : line))

export function orderDraftReducer(state: OrderDraftState, action: OrderDraftAction): OrderDraftState {
  switch (action.type) {
    case 'SET_CUSTOMER':
      // Đổi khách: giá được tính lại từ dữ liệu khách; duyệt vượt hạn mức cũ không còn áp dụng.
      return { ...state, customer: action.customer, creditApproval: null }

    case 'CLEAR_CUSTOMER':
      return { ...state, customer: null, creditApproval: null }

    case 'ADD_PRODUCT': {
      const existing = state.lines.find((line) => line.product.id === action.product.id)
      if (existing) {
        return {
          ...state,
          lines: updateLine(state.lines, existing.key, (line) => ({
            ...line,
            quantity: Math.min(MAX_LINE_QUANTITY, line.quantity + 1),
          })),
        }
      }
      const line: DraftLine = {
        key: action.key,
        product: action.product,
        quantity: 1,
        situation: action.product.hasContainer ? action.situation : null,
        customerContainer: 'USABLE',
        note: '',
      }
      return { ...state, lines: [...state.lines, line] }
    }

    case 'SET_QUANTITY':
      return { ...state, lines: updateLine(state.lines, action.key, (line) => ({ ...line, quantity: action.quantity })) }

    case 'SET_SITUATION':
      return {
        ...state,
        lines: updateLine(state.lines, action.key, (line) => ({
          ...line,
          situation: action.situation,
          // Tình trạng vỏ chỉ có nghĩa ở V4; rời V4 thì đặt lại.
          customerContainer: action.situation === 'V4' ? line.customerContainer : 'USABLE',
        })),
      }

    case 'SET_CUSTOMER_CONTAINER':
      return { ...state, lines: updateLine(state.lines, action.key, (line) => ({ ...line, customerContainer: action.condition })) }

    case 'CONVERT_UNACCEPTED_CONTAINER':
      // BR-05: vỏ hỏng → xử lý như V3; có vỏ nhưng chưa mang theo → xử lý như V2. Ghi chú lý do vào dòng.
      return {
        ...state,
        lines: updateLine(state.lines, action.key, (line) => ({
          ...line,
          situation: action.to,
          customerContainer: 'USABLE',
          note: line.customerContainer === 'DEFECTIVE' ? DEFECTIVE_CONTAINER_NOTE : NOT_BROUGHT_CONTAINER_NOTE,
        })),
      }

    case 'SET_NOTE':
      return { ...state, lines: updateLine(state.lines, action.key, (line) => ({ ...line, note: action.note })) }

    case 'SPLIT_LINE': {
      const source = state.lines.find((line) => line.key === action.key)
      if (!source || source.quantity < 2) return state
      const index = state.lines.indexOf(source)
      const copy: DraftLine = { ...source, key: action.newKey, quantity: 1 }
      const next = state.lines.map((line) => (line === source ? { ...line, quantity: line.quantity - 1 } : line))
      next.splice(index + 1, 0, copy)
      return { ...state, lines: next }
    }

    case 'REMOVE_LINE':
      return { ...state, lines: state.lines.filter((line) => line.key !== action.key) }

    case 'SET_DELIVERY_MODE':
      return { ...state, deliveryMode: action.mode, shipperId: action.mode === 'PICKUP' ? null : state.shipperId }

    case 'SET_SHIPPER':
      return { ...state, shipperId: action.shipperId }

    case 'SET_PAYMENT_METHOD':
      return { ...state, paymentMethodCode: action.code }

    case 'SET_PAYMENT':
      return { ...state, payment: action.payment }

    case 'SET_CREDIT_APPROVAL':
      return { ...state, creditApproval: action.approval }

    case 'REFRESH_SNAPSHOTS':
      // Cập nhật tồn/công nợ mới nhất từ máy chủ nhưng giữ nguyên lựa chọn của nhân viên.
      return {
        ...state,
        customer: action.customer ?? state.customer,
        lines: state.lines.map((line) => ({
          ...line,
          product: action.products.find((product) => product.id === line.product.id) ?? line.product,
        })),
        creditApproval: null,
      }

    case 'RESET':
      return initialDraft
  }
}
