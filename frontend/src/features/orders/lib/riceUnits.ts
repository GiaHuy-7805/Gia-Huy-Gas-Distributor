import type { Product } from '../types'

export const DEFAULT_RICE_BAG_KG = 25

export const RICE_QUICK_WEIGHTS: readonly { kg: number; label: string }[] = [
  { kg: 5, label: '5 kg' },
  { kg: 10, label: '10 kg' },
  { kg: 15, label: '15 kg' },
  { kg: 25, label: '25 kg (1 bao)' },
  { kg: 50, label: '50 kg (2 bao)' },
]

export function isRetailRiceProduct(product: Pick<Product, 'category' | 'unit'>): boolean {
  return product.category === 'GAO' && product.unit.trim().toLowerCase() === 'kg'
}

export function formatRiceBagEquivalent(kg: number): string {
  if (!Number.isFinite(kg) || kg <= 0) return ''
  const wholeBags = Math.floor(kg / DEFAULT_RICE_BAG_KG)
  const remainder = kg % DEFAULT_RICE_BAG_KG
  if (wholeBags === 0) return `Sớt lẻ từ bao ${DEFAULT_RICE_BAG_KG} kg`
  if (remainder === 0) return `${wholeBags} bao chuẩn ${DEFAULT_RICE_BAG_KG} kg`
  return `${wholeBags} bao ${DEFAULT_RICE_BAG_KG} kg + ${remainder} kg lẻ`
}
