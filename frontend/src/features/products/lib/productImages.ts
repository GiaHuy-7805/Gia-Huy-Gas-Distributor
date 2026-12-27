export interface ProductImagePreset {
  label: string
  url: string
}

/** Bộ 12 ảnh sản phẩm chụp studio có sẵn trong `public/images/products/`. */
export const PRESET_PRODUCT_IMAGES: readonly ProductImagePreset[] = [
  { label: 'Gas 12kg', url: '/images/products/gas-12kg.jpg' },
  { label: 'Gas 45kg', url: '/images/products/gas-45kg.jpg' },
  { label: 'Gạo túi/bao', url: '/images/products/rice-bag.jpg' },
  { label: 'Nước bình 19L', url: '/images/products/water-bottle.jpg' },
  { label: 'Bếp mặt kính', url: '/images/products/stove-glass.jpg' },
  { label: 'Bếp inox/men', url: '/images/products/stove-classic.jpg' },
  { label: 'Bếp âm', url: '/images/products/stove-builtin.jpg' },
  { label: 'Bếp mini', url: '/images/products/stove-mini.jpg' },
  { label: 'Bếp khò CN', url: '/images/products/stove-industrial.jpg' },
  { label: 'Mâm đồng & điếu', url: '/images/products/part-burner.jpg' },
  { label: 'Van & dây gas', url: '/images/products/part-valve-hose.jpg' },
  { label: 'Bộ linh kiện', url: '/images/products/part-kit.jpg' },
]

/** Suy luận ảnh mặc định thông minh khi sản phẩm chưa được gán ảnh riêng. */
export function resolveProductImage(product: {
  imageUrl?: string | null
  code?: string
  name?: string
  categoryName?: string
  hasContainer?: boolean
}): string | null {
  if (product.imageUrl && product.imageUrl.trim() !== '') return product.imageUrl.trim()
  const code = (product.code ?? '').toUpperCase()
  const name = (product.name ?? '').toLowerCase()
  const cat = (product.categoryName ?? '').toLowerCase()

  if (code.startsWith('BEP-') || (cat.includes('bếp') && !cat.includes('linh kiện'))) {
    if (name.includes('âm')) return '/images/products/stove-builtin.jpg'
    if (name.includes('mini')) return '/images/products/stove-mini.jpg'
    if (name.includes('công nghiệp') || name.includes('khò')) return '/images/products/stove-industrial.jpg'
    if (name.includes('kính')) return '/images/products/stove-glass.jpg'
    return '/images/products/stove-classic.jpg'
  }
  if (code.startsWith('LK-') || cat.includes('linh kiện')) {
    if (name.includes('đồng') || name.includes('mâm') || name.includes('đầu đốt') || name.includes('điếu')) {
      return '/images/products/part-burner.jpg'
    }
    if (name.includes('van') || name.includes('dây')) return '/images/products/part-valve-hose.jpg'
    return '/images/products/part-kit.jpg'
  }
  if (code.startsWith('GAS45') || name.includes('45kg') || cat.includes('gas lớn')) return '/images/products/gas-45kg.jpg'
  if (code.startsWith('GAS12') || product.hasContainer || cat.includes('gas')) return '/images/products/gas-12kg.jpg'
  if (code.startsWith('GAO') || cat.includes('gạo') || name.includes('gạo')) return '/images/products/rice-bag.jpg'
  if (code.startsWith('NUOC') || cat.includes('nước') || name.includes('nước')) return '/images/products/water-bottle.jpg'
  return null
}

/**
 * Nén ảnh người dùng tải lên từ máy (tối đa 640px, JPEG 82%) thành Data URL gọn nhẹ (~30-60KB)
 * để lưu thẳng vào PostgreSQL mà không cần dịch vụ lưu trữ ngoài.
 */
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
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}
