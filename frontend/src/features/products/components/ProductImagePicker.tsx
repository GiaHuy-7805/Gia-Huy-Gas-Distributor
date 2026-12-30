import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { Button, Input, Label, cn } from '../../../shared/ui'
import { getCatalogProductImage } from '../lib/productImageCatalog'
import {
  compressImageFile,
  isLegacyPresetImageUrl,
  PRESET_PRODUCT_IMAGES,
  upgradeLegacyPresetUrl,
} from '../lib/productImages'

interface ProductImagePickerProps {
  value: string
  productCode?: string
  disabled?: boolean
  onChange: (nextUrl: string) => void
}

export function ProductImagePicker({ value, productCode, disabled = false, onChange }: ProductImagePickerProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)

  const catalogUrl = getCatalogProductImage(productCode)
  const trimmedValue = value.trim()
  const displayUrl =
    trimmedValue && !isLegacyPresetImageUrl(trimmedValue)
      ? trimmedValue
      : catalogUrl ?? (trimmedValue ? upgradeLegacyPresetUrl(trimmedValue) : '')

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
        <div className="relative flex h-36 w-48 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-gradient-to-b from-slate-100/90 to-slate-200/65 shadow-xs dark:from-slate-800/80 dark:to-slate-900/90">
          {displayUrl ? (
            <img
              src={displayUrl}
              alt="Xem trước hình sản phẩm"
              className="h-full w-full object-contain p-2 drop-shadow-[0_6px_12px_rgba(15,23,42,0.18)] dark:drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)]"
            />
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
              value={displayUrl.startsWith('data:image/') ? '' : displayUrl}
              disabled={disabled}
              placeholder="https://... hoặc /images/products/catalog/gas12-plx.png"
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
        <div className="space-y-2 border-t border-border/75 pt-3">
          <p className="text-xs font-medium text-muted-foreground">Chọn nhanh ảnh mẫu có sẵn:</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {PRESET_PRODUCT_IMAGES.map((preset) => {
              const selected = displayUrl === preset.url
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => onChange(preset.url)}
                  className={cn(
                    'group flex flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-all',
                    'bg-slate-100/75 hover:border-primary/60 hover:bg-slate-100 dark:bg-slate-800/65 dark:hover:bg-slate-800',
                    selected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/25 dark:bg-primary/15'
                      : 'border-border/70',
                  )}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="h-10 w-full object-contain drop-shadow-[0_3px_6px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                  />
                  <span className="w-full truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                    {preset.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
