import { describe, expect, it } from 'vitest'
import type { Product } from '../types'
import { filterAndSortOrderProducts, isGasOnlyQuery } from './productSearch'

function makeProduct(overrides: Partial<Product> & Pick<Product, 'id' | 'code' | 'name' | 'category'>): Product {
  return {
    brand: 'Test',
    unit: 'cái',
    defaultPrice: 400_000,
    hasContainer: overrides.category === 'GAS_NHO' || overrides.category === 'GAS_LON',
    stockFull: 10,
    stockEmpty: overrides.category === 'GAS_NHO' || overrides.category === 'GAS_LON' ? 5 : null,
    ...overrides,
  }
}

describe('productSearch — ưu tiên Gas và lọc sạch khi tìm "gas"', () => {
  const sample: Product[] = [
    makeProduct({ id: '1', code: 'BEP-SH-AM88', name: 'Bếp âm mặt kính Sunhouse Mama MMB0782L', category: 'BEP_GAS' }),
    makeProduct({ id: '2', code: 'BEP-OLD', name: 'Bếp gas đôi mẫu cũ', category: 'BEP_GAS' }),
    makeProduct({ id: '3', code: 'LK-DAY', name: 'Dây dẫn gas lõi thép 1.5m', category: 'LINH_KIEN_BEP' }),
    makeProduct({ id: '4', code: 'GAO-ST25', name: 'Gạo ST25 túi 5kg', category: 'GAO' }),
    makeProduct({ id: '5', code: 'GAS45-PV', name: 'Gas PetroVietnam 45kg', category: 'GAS_LON' }),
    makeProduct({ id: '6', code: 'GAS12-PLX', name: 'Gas Petrolimex 12kg', category: 'GAS_NHO' }),
    makeProduct({ id: '7', code: 'NUOC-LV', name: 'Nước LaVie 19L', category: 'NUOC' }),
  ]

  it('luôn đưa Gas (12kg rồi 45kg) lên đầu trước Nước, Gạo, Bếp, Linh kiện', () => {
    const ordered = filterAndSortOrderProducts(sample, '')
    expect(ordered.map((p) => p.category)).toEqual([
      'GAS_NHO',
      'GAS_LON',
      'NUOC',
      'GAO',
      'BEP_GAS',
      'BEP_GAS',
      'LINH_KIEN_BEP',
    ])
  })

  it('gõ "gas" hoặc "gas 12" chỉ trả về sản phẩm Gas, loại bỏ hoàn toàn bếp và linh kiện', () => {
    expect(isGasOnlyQuery('gas')).toBe(true)
    expect(isGasOnlyQuery('  GAS 12  ')).toBe(true)
    expect(isGasOnlyQuery('gas petrolimex')).toBe(true)

    const result = filterAndSortOrderProducts(sample, 'gas')
    expect(result.map((p) => p.code)).toEqual(['GAS12-PLX', 'GAS45-PV'])
  })

  it('gõ từ khóa về bếp hoặc phụ kiện vẫn tìm bình thường', () => {
    expect(isGasOnlyQuery('bếp')).toBe(false)
    expect(isGasOnlyQuery('dây dẫn gas')).toBe(false)
    expect(isGasOnlyQuery('gas bếp')).toBe(false)

    const result = filterAndSortOrderProducts(sample, 'bếp')
    expect(result.some((p) => p.category === 'BEP_GAS')).toBe(true)
  })
})
