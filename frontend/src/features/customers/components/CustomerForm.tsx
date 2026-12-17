import { Info, Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { ChoiceGroup } from '../../../shared/components/ChoiceGroup'
import { FormField } from '../../../shared/components/FormField'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import { NumericInput } from '../../../shared/components/NumericInput'
import { useToast } from '../../../shared/hooks/useToast'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Switch, Textarea } from '../../../shared/ui'
import { todayIsoDate } from '../../../shared/utils/date'
import type { CustomerCapabilities } from '../permissions'
import {
  GROUP_HINTS,
  GROUP_LABELS,
  MAX_COLLECTION_PERIOD_DAYS,
  SHELL_CASE_HINTS,
  SHELL_CONDITION_LABELS,
  SHELL_STATUS_LABELS,
  suggestShellCase,
} from '../rules'
import {
  CUSTOMER_GROUPS,
  type AgreedPriceInput,
  type CustomerDetail,
  type CustomerGroup,
  type CustomerInput,
  type ProductRef,
  type ShellCondition,
  type ShellDeclaration,
  type ShellDeclarationStatus,
} from '../types'
import {
  emptyAgreedPriceRow,
  emptyShellForm,
  validateCustomerForm,
  type CustomerFormValues,
  type ValidationContext,
} from '../validation'
import { AgreedPriceFields } from './AgreedPriceFields'

export interface CustomerFormSubmission {
  profile: CustomerInput
  /** Chỉ có khi tạo mới. */
  shell: ShellDeclaration | null
  agreedPrices: AgreedPriceInput[]
}

interface CustomerFormProps {
  mode: 'create' | 'edit'
  initial?: CustomerDetail
  capabilities: CustomerCapabilities
  products: readonly ProductRef[]
  cancelTo: string
  onSubmit: (submission: CustomerFormSubmission) => Promise<void>
}

const fieldId = (key: string) => `cf-${key.replace(/\./g, '-')}`

function initialValues(initial: CustomerDetail | undefined): CustomerFormValues {
  return {
    name: initial?.name ?? '',
    contactPerson: initial?.contactPerson ?? '',
    phone: initial?.phone ?? '',
    address: initial?.address ?? '',
    note: initial?.note ?? '',
    group: initial?.group ?? 'LE',
    allowCredit: initial?.credit.allowCredit ?? false,
    creditLimit: initial && initial.credit.allowCredit ? initial.credit.creditLimit : null,
    collectionPeriodDays: initial?.credit.collectionPeriodDays ?? null,
    paymentDueDays: initial?.credit.paymentDueDays ?? null,
    shell: emptyShellForm(),
    agreedPrices: [],
  }
}

const SHELL_STATUSES: readonly ShellDeclarationStatus[] = ['KHONG_CO', 'CO_MANG_THEO', 'CO_CHUA_MANG']
const SHELL_CONDITIONS: readonly ShellCondition[] = ['DUNG_DUOC', 'KHONG_DAT']

export function CustomerForm({ mode, initial, capabilities, products, cancelTo, onSubmit }: CustomerFormProps) {
  const notify = useToast()
  const [values, setValues] = useState<CustomerFormValues>(() => initialValues(initial))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const rowCounter = useRef(0)
  const isCreate = mode === 'create'

  const defaultPrices = useMemo(() => Object.fromEntries(products.map((product) => [product.id, product.defaultPrice])), [products])

  const patch = (changes: Partial<CustomerFormValues>) => setValues((current) => ({ ...current, ...changes }))

  const creditLocked = !capabilities.canEditCreditLimit
  const termsLocked = !capabilities.canEditPaymentTerms || !values.allowCredit
  const shell = values.shell

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const context: ValidationContext = { mode, today: todayIsoDate(), defaultPrices }
    const result = validateCustomerForm(values, context)
    setErrors(result.errors)

    if (!result.profile) {
      const firstKey = Object.keys(result.errors)[0]
      if (firstKey) document.getElementById(fieldId(firstKey))?.focus()
      notify({ title: 'Chưa lưu được', description: 'Vui lòng kiểm tra các ô báo lỗi.', variant: 'error' })
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({ profile: result.profile, shell: result.shell, agreedPrices: result.agreedPrices })
    } catch (error) {
      setErrors(getFieldErrors(error))
      notify({ title: isCreate ? 'Không tạo được khách hàng' : 'Không lưu được thay đổi', description: getErrorMessage(error), variant: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Thông tin khách hàng</CardTitle>
          <CardDescription>Hộ gia đình (LE) hoặc quán ăn (QUAN) quyết định cách tính giá và thu nợ (BR-06).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {isCreate ? (
            <ChoiceGroup<CustomerGroup>
              legend="Nhóm khách"
              name="customer-group"
              required
              value={values.group}
              onChange={(group) => patch({ group, collectionPeriodDays: null, paymentDueDays: null })}
              options={CUSTOMER_GROUPS.map((group) => ({ value: group, label: GROUP_LABELS[group], description: GROUP_HINTS[group] }))}
            />
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold">Nhóm khách</p>
              <p className="text-sm">{GROUP_LABELS[values.group]}</p>
              <p className="text-xs text-muted-foreground">Chưa hỗ trợ đổi nhóm khách sau khi tạo: quy tắc nghiệp vụ cho việc này chưa được xác nhận.</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id={fieldId('name')} label={values.group === 'QUAN' ? 'Tên quán / đơn vị' : 'Tên khách'} required error={errors.name}>
              {(a11y) => <Input {...a11y} value={values.name} maxLength={150} onChange={(event) => patch({ name: event.target.value })} autoComplete="off" />}
            </FormField>
            <FormField id={fieldId('phone')} label="Số điện thoại" required error={errors.phone}>
              {(a11y) => <Input {...a11y} type="tel" inputMode="tel" value={values.phone} onChange={(event) => patch({ phone: event.target.value })} placeholder="0912 345 678" autoComplete="off" />}
            </FormField>
            {values.group === 'QUAN' ? (
              <FormField id={fieldId('contactPerson')} label="Người liên hệ" error={errors.contactPerson}>
                {(a11y) => <Input {...a11y} value={values.contactPerson} maxLength={150} onChange={(event) => patch({ contactPerson: event.target.value })} autoComplete="off" />}
              </FormField>
            ) : null}
            <FormField id={fieldId('address')} label="Địa chỉ" error={errors.address} className={values.group === 'QUAN' ? undefined : 'sm:col-span-2'}>
              {(a11y) => <Input {...a11y} value={values.address} maxLength={255} onChange={(event) => patch({ address: event.target.value })} autoComplete="off" />}
            </FormField>
            <FormField id={fieldId('note')} label="Ghi chú" error={errors.note} className="sm:col-span-2">
              {(a11y) => <Textarea {...a11y} value={values.note} maxLength={1000} onChange={(event) => patch({ note: event.target.value })} />}
            </FormField>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Công nợ</CardTitle>
          <CardDescription>Hạn mức do chủ cửa hàng (ADMIN) thiết lập; kỳ thu nợ do ADMIN, MANAGER chỉnh (BR-10, BR-11).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-3">
            <Switch
              id={fieldId('allowCredit')}
              checked={values.allowCredit}
              disabled={creditLocked}
              onCheckedChange={(allowCredit) => patch({ allowCredit })}
            />
            <Label htmlFor={fieldId('allowCredit')}>Cho phép khách ghi nợ</Label>
          </div>
          {creditLocked ? (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {isCreate ? 'Khách mới mặc định không cho nợ. ' : null}Chỉ chủ cửa hàng (ADMIN) bật/tắt ghi nợ và đặt hạn mức.
            </p>
          ) : null}

          {values.allowCredit ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id={fieldId('creditLimit')} label="Hạn mức nợ" required error={errors.creditLimit} hint="Đơn làm tổng nợ vượt hạn mức sẽ bị chặn, trừ khi ADMIN/MANAGER duyệt (BR-10).">
                {(a11y) => <MoneyInput {...a11y} value={values.creditLimit} onChange={(creditLimit) => patch({ creditLimit })} disabled={creditLocked} />}
              </FormField>
              {values.group === 'LE' ? (
                <FormField id={fieldId('collectionPeriodDays')} label="Kỳ thu nợ" required error={errors.collectionPeriodDays} hint={`Thu gộp theo kỳ, tối đa ${MAX_COLLECTION_PERIOD_DAYS} ngày (BR-11).`}>
                  {(a11y) => <NumericInput {...a11y} value={values.collectionPeriodDays} onChange={(collectionPeriodDays) => patch({ collectionPeriodDays })} suffix="ngày" maxDigits={3} disabled={termsLocked} />}
                </FormField>
              ) : (
                <FormField id={fieldId('paymentDueDays')} label="Hạn thanh toán mỗi đơn" required error={errors.paymentDueDays} hint="Thu nợ theo từng đơn; số ngày tính từ ngày đơn (BR-12).">
                  {(a11y) => <NumericInput {...a11y} value={values.paymentDueDays} onChange={(paymentDueDays) => patch({ paymentDueDays })} suffix="ngày" maxDigits={3} disabled={termsLocked} />}
                </FormField>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Khách này thanh toán đủ khi mua; không có hạn mức nợ.</p>
          )}
        </CardContent>
      </Card>

      {isCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Vỏ bình của khách</CardTitle>
            <CardDescription>Ghi nhận ban đầu để áp dụng BR-05 khi lập đơn. Chỉ là thông tin khai báo, chưa nhập kho và chưa tạo nợ vỏ hay cọc.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <ChoiceGroup<ShellDeclarationStatus>
              legend="Khách có sẵn vỏ không?"
              name="shell-status"
              value={shell.status}
              onChange={(status) => patch({ shell: { ...emptyShellForm(), status, note: shell.note } })}
              options={SHELL_STATUSES.map((status) => ({ value: status, label: SHELL_STATUS_LABELS[status] }))}
            />

            {shell.status !== 'KHONG_CO' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id={fieldId('shell.quantity')} label="Số vỏ" required error={errors['shell.quantity']}>
                  {(a11y) => <NumericInput {...a11y} value={shell.quantity} onChange={(quantity) => patch({ shell: { ...shell, quantity } })} maxDigits={2} suffix="vỏ" />}
                </FormField>
              </div>
            ) : null}

            {shell.status === 'CO_MANG_THEO' ? (
              <div className="space-y-3">
                <ChoiceGroup<ShellCondition>
                  legend="Tình trạng vỏ (nhân viên xác nhận)"
                  name="shell-condition"
                  required
                  value={shell.condition}
                  error={errors['shell.condition']}
                  onChange={(condition) => patch({ shell: { ...shell, condition, inspected: false } })}
                  options={SHELL_CONDITIONS.map((condition) => ({ value: condition, label: SHELL_CONDITION_LABELS[condition] }))}
                />
                {shell.condition === 'DUNG_DUOC' ? (
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-3">
                      <input
                        id={fieldId('shell.inspected')}
                        type="checkbox"
                        checked={shell.inspected}
                        onChange={(event) => patch({ shell: { ...shell, inspected: event.target.checked } })}
                        aria-invalid={Boolean(errors['shell.inspected'])}
                        className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
                      />
                      <Label htmlFor={fieldId('shell.inspected')} className="font-normal leading-snug">
                        Tôi đã kiểm tra vỏ trực tiếp: không hỏng, không rỉ, còn hạn kiểm định.
                      </Label>
                    </div>
                    {errors['shell.inspected'] ? <p role="alert" className="text-xs font-medium text-destructive">{errors['shell.inspected']}</p> : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <FormField
              id={fieldId('shell.note')}
              label={shell.condition === 'KHONG_DAT' ? 'Lý do không nhận vỏ' : 'Ghi chú về vỏ'}
              required={shell.condition === 'KHONG_DAT'}
              error={errors['shell.note']}
              hint="Chủ sở hữu vỏ được ghi nhận là KHÁCH. Thương hiệu không phân biệt khi nhận vỏ."
            >
              {(a11y) => <Textarea {...a11y} rows={2} value={shell.note} maxLength={1000} onChange={(event) => patch({ shell: { ...shell, note: event.target.value } })} />}
            </FormField>

            <div role="note" className="flex items-start gap-3 rounded-lg border bg-info-soft p-3 text-sm text-info">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                <strong>Gợi ý khi lập đơn đầu tiên:</strong> {SHELL_CASE_HINTS[suggestShellCase(shell)]} Nhân viên vẫn xác nhận lại tình huống vỏ lúc tạo đơn.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {values.group === 'QUAN' ? (
        <Card>
          <CardHeader>
            <CardTitle>Giá thỏa thuận</CardTitle>
            <CardDescription>
              Theo từng sản phẩm, kèm hiệu lực. Giá còn hiệu lực được ưu tiên hơn giá mặc định; đơn đã tạo giữ nguyên giá cũ (BR-08, BR-09).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isCreate ? (
              <p className="text-sm text-muted-foreground">Giá thỏa thuận được thêm hoặc kết thúc ở tab “Giá thỏa thuận” của trang chi tiết khách, để giữ lịch sử giá (BR-25).</p>
            ) : !capabilities.canEditAgreedPrices ? (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Chỉ chủ cửa hàng (ADMIN) đặt giá thỏa thuận. Có thể tạo khách trước, ADMIN bổ sung giá sau.
              </p>
            ) : (
              <>
                {values.agreedPrices.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có giá thỏa thuận: khách dùng giá mặc định.</p> : null}
                {values.agreedPrices.map((row, index) => (
                  <div key={row.key} className="space-y-3 rounded-lg border p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">Mức giá {index + 1}</p>
                      <Button type="button" variant="ghost" size="sm" onClick={() => patch({ agreedPrices: values.agreedPrices.filter((item) => item.key !== row.key) })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Bỏ dòng này
                      </Button>
                    </div>
                    <AgreedPriceFields
                      row={row}
                      prefix={`prices.${index}`}
                      errors={errors}
                      products={products}
                      onChange={(changes) => patch({ agreedPrices: values.agreedPrices.map((item) => (item.key === row.key ? { ...item, ...changes } : item)) })}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    rowCounter.current += 1
                    patch({ agreedPrices: [...values.agreedPrices, emptyAgreedPriceRow(`row-${rowCounter.current}`, todayIsoDate())] })
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Thêm mức giá
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" asChild>
          <Link to={cancelTo}>Hủy bỏ</Link>
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          {isCreate ? 'Tạo khách hàng' : 'Lưu thay đổi'}
        </Button>
      </div>
    </form>
  )
}
