import { UserCog } from 'lucide-react'
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { setPreviewViewerKey } from '../hooks/useOrderViewer'
import { PREVIEW_VIEWERS } from '../mocks/previewViewers'

/** Chỉ hiện khi dùng danh tính xem trước của mock. Không phải đăng nhập: chỉ để kiểm tra phạm vi theo vai trò. */
export function PreviewViewerSwitch({ previewKey }: { previewKey: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed bg-card px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
        <Label htmlFor="preview-viewer" className="font-semibold text-foreground">Xem trước theo vai trò</Label>
        <span className="hidden lg:inline">(demo, chưa phải đăng nhập thật)</span>
      </div>
      <Select value={previewKey} onValueChange={setPreviewViewerKey}>
        <SelectTrigger id="preview-viewer" className="h-9 sm:w-72">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PREVIEW_VIEWERS.map((viewer) => (
            <SelectItem key={viewer.key} value={viewer.key}>{viewer.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
