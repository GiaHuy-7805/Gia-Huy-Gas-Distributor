import { ShieldCheck, ShieldX } from 'lucide-react'
import { Alert, Button } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { CreditEvaluation } from '../types'

interface CreditPanelProps {
  credit: CreditEvaluation
  approved: boolean
  /** ADMIN/MANAGER mới thấy nút duyệt. */
  canApprove: boolean
  onRequestApproval: () => void
  onRevokeApproval: () => void
  onPayAtLeast: (amount: number) => void
  onPayFull: () => void
}

/** Cảnh báo và hành động xử lý hạn mức nợ (BR-10). Không hiện khi đơn không phát sinh nợ. */
export function CreditPanel({ credit, approved, canApprove, onRequestApproval, onRevokeApproval, onPayAtLeast, onPayFull }: CreditPanelProps) {
  if (credit.status === 'NONE') return null

  if (credit.status === 'OK') {
    return (
      <Alert variant="info" title="Ghi nợ trong hạn mức">
        Nợ sau đơn <strong>{formatVnd(credit.debtAfter)}</strong> / hạn mức {formatVnd(credit.limit)}.
      </Alert>
    )
  }

  if (credit.status === 'NOT_ALLOWED') {
    return (
      <Alert variant="destructive" title="Khách không được phép ghi nợ">
        <p>Còn {formatVnd(credit.newDebt)} chưa thu. Cần thu đủ; chỉ ADMIN mới đổi được quyền ghi nợ trong hồ sơ khách.</p>
        <Button type="button" size="sm" className="mt-2" onClick={onPayFull}>Thu đủ</Button>
      </Alert>
    )
  }

  if (approved) {
    return (
      <Alert variant="success" title="Đã duyệt vượt hạn mức">
        <p>Nợ sau đơn {formatVnd(credit.debtAfter)} vượt hạn mức {formatVnd(credit.limit)} {formatVnd(credit.exceededBy)}.</p>
        <Button type="button" size="sm" variant="outline" className="mt-2" onClick={onRevokeApproval}>
          <ShieldX className="h-4 w-4" aria-hidden="true" /> Bỏ duyệt
        </Button>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive" title="Vượt hạn mức nợ — đơn bị chặn">
      <p>
        Nợ sau đơn <strong>{formatVnd(credit.debtAfter)}</strong>, hạn mức {formatVnd(credit.limit)}: vượt <strong>{formatVnd(credit.exceededBy)}</strong>.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {credit.minPaymentToFit !== null ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onPayAtLeast(credit.minPaymentToFit ?? 0)}>
            Thu tối thiểu {formatVnd(credit.minPaymentToFit)}
          </Button>
        ) : null}
        {canApprove ? (
          <Button type="button" size="sm" onClick={onRequestApproval}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Duyệt vượt hạn mức
          </Button>
        ) : (
          <p className="text-xs">Cần ADMIN hoặc MANAGER duyệt, hoặc thu thêm tiền.</p>
        )}
      </div>
    </Alert>
  )
}
