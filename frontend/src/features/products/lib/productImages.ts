import { getCatalogProductImage } from './productImageCatalog'

export interface ProductImagePreset {
  label: string
  url: string
}

export const PRESET_PRODUCT_IMAGES: readonly ProductImagePreset[] = [
  { label: 'Gas 12kg', url: '/images/products/gas-12kg.png' },
  { label: 'Gas 45kg', url: '/images/products/gas-45kg.png' },
  { label: 'Gạo túi/bao', url: '/images/products/rice-bag.png' },
  { label: 'Nước bình 19L', url: '/images/products/water-bottle.png' },
  { label: 'Bếp mặt kính', url: '/images/products/stove-glass.png' },
  { label: 'Bếp inox/men', url: '/images/products/stove-classic.png' },
  { label: 'Bếp âm', url: '/images/products/stove-builtin.png' },
  { label: 'Bếp mini', url: '/images/products/stove-mini.png' },
  { label: 'Bếp khò CN', url: '/images/products/stove-industrial.png' },
  { label: 'Mâm đồng & điếu', url: '/images/products/part-burner.png' },
  { label: 'Van & dây gas', url: '/images/products/part-valve-hose.png' },
  { label: 'Bộ linh kiện', url: '/images/products/part-kit.png' },
]

const LEGACY_PRESET_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  PRESET_PRODUCT_IMAGES.map((preset) => [preset.url.replace(/\.png$/i, '.jpg'), preset.url]),
)

export function isLegacyPresetImageUrl(url?: string | null): boolean {
  if (!url) return false
  return Object.prototype.hasOwnProperty.call(LEGACY_PRESET_MAP, url.trim())
}

export function upgradeLegacyPresetUrl(url: string): string {
  const trimmed = url.trim()
  return LEGACY_PRESET_MAP[trimmed] ?? trimmed
}

export function resolveProductImage(product: {
  imageUrl?: string | null
  code?: string
  name?: string
  categoryName?: string
  hasContainer?: boolean
}): string | null {
  const rawUrl = product.imageUrl?.trim() ?? ''
  if (rawUrl && !isLegacyPresetImageUrl(rawUrl)) {
    return rawUrl
  }

  const catalogImg = getCatalogProductImage(product.code)
  if (catalogImg) {
    return catalogImg
  }

  if (rawUrl) {
    return upgradeLegacyPresetUrl(rawUrl)
  }

  const code = (product.code ?? '').toUpperCase()
  const name = (product.name ?? '').toLowerCase()
  const cat = (product.categoryName ?? '').toLowerCase()

  if (code.startsWith('BEP-') || (cat.includes('bếp') && !cat.includes('linh kiện'))) {
    if (name.includes('âm')) return '/images/products/stove-builtin.png'
    if (name.includes('mini')) return '/images/products/stove-mini.png'
    if (name.includes('công nghiệp') || name.includes('khò')) return '/images/products/stove-industrial.png'
    if (name.includes('kính')) return '/images/products/stove-glass.png'
    return '/images/products/stove-classic.png'
  }
  if (code.startsWith('LK-') || cat.includes('linh kiện')) {
    if (name.includes('đồng') || name.includes('mâm') || name.includes('đầu đốt') || name.includes('điếu')) {
      return '/images/products/part-burner.png'
    }
    if (name.includes('van') || name.includes('dây')) return '/images/products/part-valve-hose.png'
    return '/images/products/part-kit.png'
  }
  if (code.startsWith('GAS45') || name.includes('45kg') || cat.includes('gas lớn')) return '/images/products/gas-45kg.png'
  if (code.startsWith('GAS12') || product.hasContainer || cat.includes('gas')) return '/images/products/gas-12kg.png'
  if (code.startsWith('GAO') || cat.includes('gạo') || name.includes('gạo')) return '/images/products/rice-bag.png'
  if (code.startsWith('NUOC') || cat.includes('nước') || name.includes('nước')) return '/images/products/water-bottle.png'
  return null
}

export function compressImageFile(file: File, maxDimension = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP).'))
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Ảnh gốc vượt quá 10MB. Vui lòng chọn ảnh nhỏ hơn.'))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Không đọc được tệp hình ảnh.'))
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '')
      const img = new Image()
      img.onerror = () => resolve(dataUrl)
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(dataUrl)
          return
        }
        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        const hasAlphaSource = file.type === 'image/png' || file.type === 'image/webp'
        resolve(hasAlphaSource ? canvas.toDataURL('image/webp', 0.88) : canvas.toDataURL('image/jpeg', 0.84))
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}
