import { Loader2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { useNotify } from '../../../shared/components/useNotify'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '../../../shared/ui'
import {
  CATALOG_LIMITS,
  CATALOG_STATUS_LABELS,
  WAREHOUSE_LABELS,
  type CatalogInput,
  type CatalogItem,
  type CatalogService,
  type CatalogStatus,
  type WarehouseCode,
} from '../types'

type FormField = 'code' | 'name' | 'description' | 'warehouse'
type FormErrors = Partial<Record<FormField, string>>

interface CatalogFormDialogProps {
  /** `null` = thêm mới; có giá trị = sửa. */
  item: CatalogItem | null
  /** `thương hiệu` hoặc `loại hàng`. */
  noun: string
  service: CatalogService
  /** Loại hàng: bắt buộc chọn kho khi tạo, khóa khi sửa. */
  withWarehouse?: boolean
  onClose: () => void
  onSaved: () => void
}

const CODE_PATTERN = /^[A-Z0-9_-]+$/

function validate(values: CatalogInput, noun: string): FormErrors {
  const errors: FormErrors = {}
  if (!values.code) errors.code = 'Nhập mã.'
  else if (values.code.length < CATALOG_LIMITS.codeMin || values.code.length > CATALOG_LIMITS.codeMax)
    errors.code = `Mã dài ${CATALOG_LIMITS.codeMin}–${CATALOG_LIMITS.codeMax} ký tự.`
  else if (!CODE_PATTERN.test(values.code)) errors.code = 'Mã chỉ gồm chữ không dấu, số, gạch ngang và gạch dưới.'

  if (!values.name) errors.name = `Nhập tên ${noun}.`
  else if (values.name.length > CATALOG_LIMITS.nameMax) errors.name = `Tên tối đa ${CATALOG_LIMITS.nameMax} ký tự.`

  if (values.description.length > CATALOG_LIMITS.descriptionMax)
    errors.description = `Mô tả tối đa ${CATALOG_LIMITS.descriptionMax} ký tự.`
  return errors
}

const FIELD_ORDER: readonly FormField[] = ['code', 'name', 'warehouse', 'description']

/** Form thêm/sửa dùng chung cho thương hiệu và loại hàng. Lỗi trùng mã/tên lấy từ phản hồi của service. */
export function CatalogFormDialog({ item, noun, service, withWarehouse = false, onClose, onSaved }: CatalogFormDialogProps) {
  const notify = useNotify()
  const isEdit = item !== null
  const inUse = (item?.productCount ?? 0) > 0

  const [code, setCode] = useState(item?.code ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [status, setStatus] = useState<CatalogStatus>(item?.status ?? 'ACTIVE')
  const [warehouse, setWarehouse] = useState<WarehouseCode | ''>(item?.warehouse ?? '')
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fieldRefs = useRef<Partial<Record<FormField, HTMLInputElement | HTMLTextAreaElement | null>>>({})

  const focusFirstError = (found: FormErrors) => {
    const first = FIELD_ORDER.find((field) => found[field])
    if (first === 'warehouse') document.getElementById('catalog-warehouse')?.focus()
    else if (first) fieldRefs.current[first]?.focus()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    const values: CatalogInput = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
      status,
      ...(withWarehouse && warehouse ? { warehouse } : {}),
    }
    const found = validate(values, noun)
    if (withWarehouse && !item && !warehouse) found.warehouse = 'Chọn kho.'
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length > 0) {
      focusFirstError(found)
      return
    }

    setSubmitting(true)
    try {
      if (item) await service.update(item.id, values)
      else await service.create(values)
      notify({
        title: isEdit ? `Đã cập nhật ${noun}` : `Đã thêm ${noun}`,
        description: `${values.name} (${values.code})`,
      })
      onSaved()
      onClose()
    } catch (error) {
      const fromServer = getFieldErrors(error)
      const mapped: FormErrors = {}
      for (const field of FIELD_ORDER) {
        if (fromServer[field]) mapped[field] = fromServer[field]
      }
      setErrors(mapped)
      if (Object.keys(mapped).length > 0) focusFirstError(mapped)
      // Lỗi theo trường đã hiện dưới ô nhập; các lỗi khác (mạng, 404, 501...) hiện ở đầu form.
      if (Object.keys(mapped).length === 0 || !(error instanceof ApiError)) setFormError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const describedBy = (field: FormField) => (errors[field] ? `${field}-error` : undefined)

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? `Sửa ${noun}` : `Thêm ${noun}`}</DialogTitle>
          <DialogDescription>
            {isEdit ? `Cập nhật thông tin ${noun}.` : `Nhập thông tin ${noun} mới. Mã và tên không được trùng với mục đã có.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {inUse ? (
            <p role="note" className="rounded-md border border-warning/40 bg-warning-soft p-3 text-sm text-warning">
              Đang có {item?.productCount} sản phẩm sử dụng {noun} này. Mã được khóa để không làm mất liên kết; đổi tên sẽ hiển thị tên mới ở các sản phẩm đó.
              {status === 'INACTIVE' ? ' Chuyển sang “Ngừng dùng” không xóa liên kết của sản phẩm hiện có.' : ''}
            </p>
          ) : null}

          {formError ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {formError}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="catalog-code">Mã <span className="text-destructive" aria-hidden="true">*</span></Label>
            <Input
              id="catalog-code"
              ref={(element) => { fieldRefs.current.code = element }}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              maxLength={CATALOG_LIMITS.codeMax}
              disabled={inUse || submitting}
              autoComplete="off"
              placeholder="VD: GAS_LON"
              aria-required="true"
              aria-invalid={errors.code ? true : undefined}
              aria-describedby={describedBy('code')}
              className="font-mono"
            />
            {errors.code ? <p id="code-error" className="text-sm text-destructive">{errors.code}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="catalog-name">Tên {noun} <span className="text-destructive" aria-hidden="true">*</span></Label>
            <Input
              id="catalog-name"
              ref={(element) => { fieldRefs.current.name = element }}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={CATALOG_LIMITS.nameMax}
              disabled={submitting}
              autoComplete="off"
              aria-required="true"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy('name')}
            />
            {errors.name ? <p id="name-error" className="text-sm text-destructive">{errors.name}</p> : null}
          </div>

          {withWarehouse ? (
            <div className="space-y-2">
              <Label htmlFor="catalog-warehouse">Kho <span className="text-destructive" aria-hidden="true">*</span></Label>
              <Select value={warehouse} onValueChange={(value) => setWarehouse(value as WarehouseCode)} disabled={isEdit || submitting}>
                <SelectTrigger
                  id="catalog-warehouse"
                  aria-required="true"
                  aria-invalid={errors.warehouse ? true : undefined}
                  aria-describedby={describedBy('warehouse')}
                >
                  <SelectValue placeholder="Chọn kho" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(WAREHOUSE_LABELS) as WarehouseCode[]).map((value) => (
                    <SelectItem key={value} value={value}>{WAREHOUSE_LABELS[value]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.warehouse ? <p id="warehouse-error" className="text-sm text-destructive">{errors.warehouse}</p> : null}
              <p className="text-xs text-muted-foreground">Kho gắn cố định với loại hàng, không đổi được sau khi tạo.</p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="catalog-description">Mô tả</Label>
            <Textarea
              id="catalog-description"
              ref={(element) => { fieldRefs.current.description = element }}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={CATALOG_LIMITS.descriptionMax}
              disabled={submitting}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={describedBy('description')}
            />
            {errors.description ? <p id="description-error" className="text-sm text-destructive">{errors.description}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="catalog-status">Trạng thái</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as CatalogStatus)} disabled={submitting}>
              <SelectTrigger id="catalog-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(CATALOG_STATUS_LABELS) as CatalogStatus[]).map((value) => (
                  <SelectItem key={value} value={value}>{CATALOG_STATUS_LABELS[value]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Hủy</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isEdit ? 'Lưu thay đổi' : `Thêm ${noun}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
