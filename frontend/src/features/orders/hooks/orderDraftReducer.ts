import { MAX_LINE_QUANTITY } from '../lib/calculator'
import { DEFAULT_RICE_BAG_KG, isRetailRiceProduct } from '../lib/riceUnits'
import type { Customer, DeliveryMode, DraftLine, Product } from '../types'

export interface OrderDraftState {
  customer: Customer | null
  lines: readonly DraftLine[]
  deliveryMode: DeliveryMode
  note: string
  shipperId: string
}

export const initialDraft: OrderDraftState = {
  customer: null,
  lines: [],
  deliveryMode: 'PICKUP',
  note: '',
  shipperId: '',
}

export type OrderDraftAction =
  | { type: 'SET_CUSTOMER'; customer: Customer }
  | { type: 'CLEAR_CUSTOMER' }
  | { type: 'ADD_PRODUCT'; product: Product; key: string }
  | { type: 'SET_QUANTITY'; key: string; quantity: number }
  | { type: 'REMOVE_LINE'; key: string }
  | { type: 'SET_SHELL_COUNT'; key: string; count: number }
  | { type: 'SET_SHIPPER'; shipperId: string }
  | { type: 'LOAD'; draft: OrderDraftState }
  | { type: 'SET_DELIVERY_MODE'; mode: DeliveryMode }
  | { type: 'SET_NOTE'; note: string }
  | { type: 'REFRESH_SNAPSHOTS'; products: readonly Product[]; customer: Customer | null }
  | { type: 'RESET' }

export function orderDraftReducer(state: OrderDraftState, action: OrderDraftAction): OrderDraftState {
  switch (action.type) {
    case 'SET_CUSTOMER':
      return { ...state, customer: action.customer }
    case 'CLEAR_CUSTOMER':
      return { ...state, customer: null }
    case 'ADD_PRODUCT': {
      const step = isRetailRiceProduct(action.product) ? DEFAULT_RICE_BAG_KG : 1
      const existing = state.lines.find((line) => line.product.id === action.product.id)
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((line) => (line.key === existing.key ? { ...line, quantity: Math.min(MAX_LINE_QUANTITY, line.quantity + step) } : line)),
        }
      }
      return { ...state, lines: [...state.lines, { key: action.key, product: action.product, quantity: step }] }
    }
    case 'SET_QUANTITY':
      return { ...state, lines: state.lines.map((line) => (line.key === action.key ? { ...line, quantity: action.quantity } : line)) }
    case 'REMOVE_LINE':
      return { ...state, lines: state.lines.filter((line) => line.key !== action.key) }
    case 'SET_SHELL_COUNT':
      return { ...state, lines: state.lines.map((line) => (line.key === action.key ? { ...line, shellCount: action.count } : line)) }
    case 'SET_SHIPPER':
      return { ...state, shipperId: action.shipperId }
    case 'LOAD':
      return action.draft
    case 'SET_DELIVERY_MODE':
      return { ...state, deliveryMode: action.mode }
    case 'SET_NOTE':
      return { ...state, note: action.note }
    case 'REFRESH_SNAPSHOTS':
      return {
        ...state,
        customer: action.customer ?? state.customer,
        lines: state.lines.map((line) => ({ ...line, product: action.products.find((product) => product.id === line.product.id) ?? line.product })),
      }
    case 'RESET':
      return initialDraft
  }
}
