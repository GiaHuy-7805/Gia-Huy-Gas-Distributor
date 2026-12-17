import type { AppliedPrice, Customer, NegotiatedPrice, Product } from '../types'

/** `dateKey` dạng `yyyy-MM-dd` theo giờ Việt Nam; so sánh chuỗi là đủ vì cùng định dạng. */
export function isNegotiatedPriceEffective(price: NegotiatedPrice, dateKey: string): boolean {
  return price.validFrom <= dateKey && (price.validTo === null || dateKey <= price.validTo)
}

/**
 * BR-08: giá thỏa thuận còn hiệu lực của khách được ưu tiên, nếu không có thì dùng giá mặc định.
 * Đây chỉ là PREVIEW để hiển thị; backend áp giá và chụp lại vào dòng đơn (BR-09).
 */
export function resolveAppliedPrice(
  customer: Pick<Customer, 'negotiatedPrices'> | null,
  product: Pick<Product, 'id' | 'defaultPrice'>,
  dateKey: string,
): AppliedPrice {
  const forProduct = customer?.negotiatedPrices.filter((price) => price.productId === product.id) ?? []
  const effective = forProduct
    .filter((price) => isNegotiatedPriceEffective(price, dateKey))
    // Nhiều mức cùng hiệu lực: lấy mức bắt đầu muộn nhất (mức mới nhất).
    .sort((a, b) => (a.validFrom < b.validFrom ? 1 : -1))[0]

  if (effective) {
    return {
      unitPrice: effective.price,
      source: 'NEGOTIATED',
      validFrom: effective.validFrom,
      validTo: effective.validTo,
      note: effective.note,
    }
  }

  const skipped = forProduct.some((price) => price.validTo !== null && price.validTo < dateKey)
    ? 'EXPIRED'
    : forProduct.some((price) => price.validFrom > dateKey)
      ? 'NOT_STARTED'
      : undefined

  return {
    unitPrice: product.defaultPrice,
    source: 'DEFAULT',
    validFrom: null,
    validTo: null,
    negotiatedSkipped: skipped,
  }
}
