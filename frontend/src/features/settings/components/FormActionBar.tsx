import { Loader2, Save, Undo2 } from 'lucide-react'
import { Button } from '../../../shared/ui'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import type { SaveStatus } from '../hooks/useSaveAction'

interface FormActionBarProps {
  dirty: boolean
  saving: boolean
  status: SaveStatus
  onSave: () => void
  onCancel: () => void
  onDismissStatus: () => void
  saveLabel?: string
}

/** Thanh Lưu/Hủy dính cuối vùng nội dung; thông báo lưu thành công/thất bại hiện ngay phía trên. */
export function FormActionBar({ dirty, saving, status, onSave, onCancel, onDismissStatus, saveLabel = 'Lưu thay đổi' }: FormActionBarProps) {
  const showSuccess = status.kind === 'success' && !dirty
  return (
    <div className="sticky bottom-0 z-10 -mx-1 mt-6 space-y-2 bg-background/95 px-1 pb-2 pt-3 backdrop-blur">
      {status.kind === 'error' ? <InlineNotice variant="error" onDismiss={onDismissStatus}>{status.message}</InlineNotice> : null}
      {showSuccess ? <InlineNotice variant="success" onDismiss={onDismissStatus}>{status.message}</InlineNotice> : null}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-sm">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {dirty ? <span className="font-semibold text-warning">Có thay đổi chưa lưu</span> : 'Chưa có thay đổi'}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel} disabled={!dirty || saving}>
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            Hủy thay đổi
          </Button>
          <Button onClick={onSave} disabled={!dirty || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            {saveLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
