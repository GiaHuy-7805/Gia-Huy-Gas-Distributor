import { ShieldCheck } from 'lucide-react'
import { useId, useState } from 'react'
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label,
} from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { CreditEvaluation, Customer } from '../types'

interface CreditApprovalDialogProps {
  open: boolean
  customer: Customer
  credit: CreditEvaluation
  approverRole: 'ADMIN' | 'MANAGER'
  onOpenChange: (open: boolean) => void
  onConfirm: (note: string) => void
}

/** Hộp thoại xác nhận duyệt vượt hạn mức: hiển thị rõ tác động trước khi đồng ý (BR-10, BR-24). */
export function CreditApprovalDialog({ open, customer, credit, approverRole, onOpenChange, onConfirm }: CreditApprovalDialogProps) {
  const [note, setNote] = useState('')
  const noteId = useId()

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) setNote(''); onOpenChange(next) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Duyệt vượt hạn mức nợ?</DialogTitle>
          <DialogDescription>
            Bạn ({approverRole}) đang duyệt cho {customer.name} nợ vượt hạn mức. Thao tác này được ghi nhật ký.
          </DialogDescription>
        </DialogHeader>
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-lg bg-muted/60 p-3 text-sm">
          <dt className="text-muted-foreground">Nợ hiện tại</dt><dd className="text-right font-semibold tabular-nums">{formatVnd(customer.currentDebt)}</dd>
          <dt className="text-muted-foreground">Nợ phát sinh từ đơn này</dt><dd className="text-right font-semibold tabular-nums">+{formatVnd(credit.newDebt)}</dd>
          <dt className="text-muted-foreground">Nợ sau đơn</dt><dd className="text-right font-bold tabular-nums">{formatVnd(credit.debtAfter)}</dd>
          <dt className="text-muted-foreground">Hạn mức</dt><dd className="text-right font-semibold tabular-nums">{formatVnd(credit.limit)}</dd>
          <dt className="font-semibold text-destructive">Vượt hạn mức</dt><dd className="text-right font-bold tabular-nums text-destructive">{formatVnd(credit.exceededBy)}</dd>
        </dl>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor={noteId}>Ghi chú <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
          <Input id={noteId} value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="Lý do duyệt, cam kết thanh toán…" />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Nếu bạn tăng nợ thêm sau khi duyệt, cần duyệt lại. Backend vẫn kiểm tra quyền duyệt.</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Quay lại</Button>
          <Button type="button" onClick={() => { onConfirm(note.trim()); setNote('') }}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Duyệt vượt hạn mức
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
