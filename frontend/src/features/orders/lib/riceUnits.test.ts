import { describe, expect, it } from 'vitest'
import { initialDraft, orderDraftReducer } from '../hooks/orderDraftReducer'
import type { Product } from '../types'
import { DEFAULT_RICE_BAG_KG, formatRiceBagEquivalent, isRetailRiceProduct } from './riceUnits'

const retailRice: Product = {
  id: 'p-gao-nh',
  code: 'GAO-NH-25',
  name: 'Gạo Nàng Hoa',
  brand: 'Gạo Nàng Hoa',
  category: 'GAO',
  unit: 'kg',
  defaultPrice: 21_200,
  hasContainer: false,
  stockFull: 375,
  stockEmpty: null,
}

const gas12: Product = {
  id: 'p-gas-12',
  code: 'GAS12-PLX',
  name: 'Gas Petrolimex 12kg',
  brand: 'Petrolimex',
  category: 'GAS_NHO',
  unit: 'bình',
  defaultPrice: 615_000,
  hasContainer: true,
  stockFull: 20,
  stockEmpty: 10,
}

describe('riceUnits — bán lẻ gạo theo kg (mặc định 1 bao chuẩn 25kg)', () => {
  it('nhận diện đúng mặt hàng gạo bán theo kg', () => {
    expect(isRetailRiceProduct(retailRice)).toBe(true)
    expect(isRetailRiceProduct(gas12)).toBe(false)
    expect(isRetailRiceProduct({ category: 'GAO', unit: 'túi' })).toBe(false)
  })

  it('thêm gạo vào đơn mặc định 25kg, bấm thêm lần 2 cộng thêm 25kg, vẫn sớt lẻ được về 10kg', () => {
    let state = orderDraftReducer(initialDraft, { type: 'ADD_PRODUCT', product: retailRice, key: 'line-1' })
    expect(state.lines[0]?.quantity).toBe(DEFAULT_RICE_BAG_KG)

    state = orderDraftReducer(state, { type: 'ADD_PRODUCT', product: retailRice, key: 'line-2' })
    expect(state.lines[0]?.quantity).toBe(50)

    state = orderDraftReducer(state, { type: 'SET_QUANTITY', key: 'line-1', quantity: 10 })
    expect(state.lines[0]?.quantity).toBe(10)
    expect((state.lines[0]?.quantity ?? 0) * retailRice.defaultPrice).toBe(212_000)
  })

  it('quy đổi trực quan số kg sang bao 25kg và phần sớt lẻ', () => {
    expect(formatRiceBagEquivalent(10)).toBe('Sớt lẻ từ bao 25 kg')
    expect(formatRiceBagEquivalent(25)).toBe('1 bao chuẩn 25 kg')
    expect(formatRiceBagEquivalent(35)).toBe('1 bao 25 kg + 10 kg lẻ')
    expect(formatRiceBagEquivalent(50)).toBe('2 bao chuẩn 25 kg')
  })
})
