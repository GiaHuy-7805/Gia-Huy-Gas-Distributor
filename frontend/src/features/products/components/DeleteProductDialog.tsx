import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { productService } from '../services/productService'
import type { ProductDetail } from '../types'

interface DeleteProductDialogProps {
  open: boolean
  product: ProductDetail
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}

/** Xóa vĩnh viễn: chỉ dùng cho sản phẩm chưa có giao dịch (UI không mở hộp thoại này cho sản phẩm đã có). */
export function DeleteProductDialog({ open, product, onOpenChange, onDeleted }: DeleteProductDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setSaving(true)
    setError(null)
    try {
      await productService.deleteProduct(product.id)
      onDeleted()
    } catch (e) {
      setError(getErrorMessage(e, 'Không xóa được sản phẩm. Vui lòng thử lại.'))
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) { setError(null); onOpenChange(next) } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa sản phẩm này?</DialogTitle>
          <DialogDescription>{product.name} · {product.code}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3 text-sm">
          {error ? <Alert variant="destructive">{error}</Alert> : null}
          <Alert variant="warning" title="Không thể hoàn tác">
            Sản phẩm và lịch sử giá của nó sẽ bị xóa vĩnh viễn. Chỉ xóa được vì sản phẩm chưa có giao dịch nào; nếu chỉ muốn ngừng bán, hãy chọn “Ngừng kinh doanh”.
          </Alert>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>Quay lại</Button>
          <Button type="button" variant="destructive" disabled={saving} onClick={() => void confirm()}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> {saving ? 'Đang xóa…' : 'Xóa sản phẩm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
