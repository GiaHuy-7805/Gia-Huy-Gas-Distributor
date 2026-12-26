import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { Button, Input, Label, cn } from '../../../shared/ui'
import { compressImageFile, PRESET_PRODUCT_IMAGES } from '../lib/productImages'

interface ProductImagePickerProps {
  value: string
  disabled?: boolean
  onChange: (nextUrl: string) => void
}

/** Bộ chọn hình ảnh sản phẩm: tải ảnh từ máy tính, dán đường dẫn URL, hoặc chọn nhanh ảnh studio có sẵn. */
export function ProductImagePicker({ value, disabled = false, onChange }: ProductImagePickerProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError(null)
    setProcessing(true)
    try {
      const compressed = await compressImageFile(file)
      onChange(compressed)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không xử lý được hình ảnh.')
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative flex h-36 w-48 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-white shadow-xs">
          {value ? (
            <img src={value} alt="Xem trước hình sản phẩm" className="h-full w-full object-contain p-1.5" />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-center text-muted-foreground">
              <ImagePlus className="h-7 w-7 opacity-60" aria-hidden="true" />
              <span className="text-xs">Chưa có hình ảnh</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              disabled={disabled || processing}
              onChange={(e) => void handleFile(e)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || processing}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {processing ? 'Đang xử lý ảnh…' : 'Tải ảnh từ máy'}
            </Button>
            {value ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => onChange('')}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Xóa ảnh
              </Button>
            ) : null}
          </div>

          <div className="space-y-1">
            <Label htmlFor="product-image-url" className="text-xs text-muted-foreground">
              Hoặc dán đường dẫn ảnh (URL)
            </Label>
            <Input
              id="product-image-url"
              value={value.startsWith('data:image/') ? '' : value}
              disabled={disabled}
              placeholder="https://... hoặc /images/products/stove-glass.jpg"
              onChange={(e) => onChange(e.target.value)}
              className="h-8 text-xs"
            />
            {value.startsWith('data:image/') ? (
              <p className="text-[11px] font-medium text-success">Đã nạp ảnh tải lên từ máy tính (sẵn sàng lưu).</p>
            ) : null}
          </div>

          {uploadError ? <p role="alert" className="text-xs font-medium text-destructive">{uploadError}</p> : null}
        </div>
      </div>

      {!disabled ? (
        <div className="space-y-1.5 border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground">Chọn nhanh ảnh mẫu có sẵn:</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {PRESET_PRODUCT_IMAGES.map((preset) => {
              const selected = value === preset.url
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => onChange(preset.url)}
                  className={cn(
                    'group flex flex-col items-center gap-1 rounded-lg border bg-white p-1.5 text-center transition-all hover:border-primary/60',
                    selected ? 'border-primary ring-2 ring-primary/25' : 'border-border/70',
                  )}
                >
                  <img src={preset.url} alt={preset.label} className="h-10 w-full object-contain" />
                  <span className="w-full truncate text-[10px] font-medium text-foreground/85">{preset.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
