import { PackageCheck, PackageX } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { formatQuantity } from '../../../shared/utils/format'
import { productService } from '../services/productService'
import type { ProductDetail, ProductStatus } from '../types'

interface ProductStatusDialogProps {
  open: boolean
  product: ProductDetail
  /** Trạng thái sẽ chuyển sang. */
  target: ProductStatus
  onOpenChange: (open: boolean) => void
  onSaved: (product: ProductDetail) => void
}

/** Xác nhận ngừng/mở lại kinh doanh, nêu rõ tác động. Đây là cách ưu tiên thay cho xóa để giữ lịch sử. */
export function ProductStatusDialog({ open, product, target, onOpenChange, onSaved }: ProductStatusDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const stopping = target === 'NGUNG_KINH_DOANH'
  const hasStock = product.stock.full > 0 || (product.stock.empty ?? 0) > 0

  const confirm = async () => {
    setSaving(true)
    setError(null)
    try {
      onSaved(await productService.setProductStatus(product.id, target))
    } catch (e) {
      setError(getErrorMessage(e, 'Không đổi được trạng thái. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) { setError(null); onOpenChange(next) } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stopping ? 'Ngừng kinh doanh sản phẩm?' : 'Mở lại kinh doanh sản phẩm?'}</DialogTitle>
          <DialogDescription>{product.name} · {product.code}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3 text-sm">
          {error ? <Alert variant="destructive">{error}</Alert> : null}
          {stopping ? (
            <>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Sản phẩm không còn xuất hiện khi lập đơn hoặc nhập hàng mới.</li>
                <li>Lịch sử đơn, hóa đơn, tồn kho và lịch sử giá được <strong className="text-foreground">giữ nguyên</strong>.</li>
                <li>Có thể mở lại kinh doanh bất cứ lúc nào.</li>
              </ul>
              {hasStock ? (
                <Alert variant="warning" title="Sản phẩm vẫn còn tồn">
                  Còn {formatQuantity(product.stock.full)} {product.unit}{product.hasContainer ? ` đầy và ${formatQuantity(product.stock.empty)} vỏ rỗng` : ''}. Xử lý tồn ở module Kho nếu cần.
                </Alert>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground">Sản phẩm sẽ xuất hiện trở lại khi lập đơn và nhập hàng. Lịch sử giá và tồn kho không đổi.</p>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>Quay lại</Button>
          <Button type="button" variant={stopping ? 'destructive' : 'default'} disabled={saving} onClick={() => void confirm()}>
            {stopping ? <PackageX className="h-4 w-4" aria-hidden="true" /> : <PackageCheck className="h-4 w-4" aria-hidden="true" />}
            {saving ? 'Đang lưu…' : stopping ? 'Ngừng kinh doanh' : 'Mở lại kinh doanh'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
