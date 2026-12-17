import { Download } from 'lucide-react'
import { useToast } from '../../../shared/hooks/useToast'
import { Button } from '../../../shared/ui'
import { downloadCsv, type CsvCell } from '../../../shared/utils/csv'

export { KpiCard as Kpi } from '../../../shared/components/KpiCard'

interface ExportCsvButtonProps {
  fileName: string
  /** Gọi lúc bấm để lấy đúng dữ liệu đang hiển thị. */
  buildRows: () => (readonly CsvCell[])[]
  disabled?: boolean
}

/** Xuất CSV từ dữ liệu đang hiển thị (phía trình duyệt). Không phải .xlsx và không do backend tạo. */
export function ExportCsvButton({ fileName, buildRows, disabled }: ExportCsvButtonProps) {
  const notify = useToast()
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled}
      title="Tạo tệp CSV từ dữ liệu đang hiển thị; mở được bằng Excel"
      onClick={() => {
        downloadCsv(fileName, buildRows())
        notify({ title: 'Đã tạo tệp CSV', description: fileName, variant: 'success' })
      }}
    >
      <Download className="h-4 w-4" aria-hidden="true" /> Xuất CSV
    </Button>
  )
}
