import { useId, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Button, Checkbox, Input, Label } from '../../../shared/ui'
import { customerService } from '../../customers/services/customerService'
import { orderService } from '../services/orderService'
import type { Customer, CustomerGroup } from '../types'

/** Tạo nhanh khách ngay trong ô tìm của form đơn: chỉ tên, SĐT, địa chỉ, nhóm và quyền mua nợ. */
export function QuickCustomerForm({ initialName, onCreated, onCancel }: { initialName: string; onCreated: (customer: Customer) => void; onCancel: () => void }) {
  const id = useId()
  const isPhone = /^[\d\s.+-]+$/.test(initialName)
  const [name, setName] = useState(isPhone ? '' : initialName)
  const [phone, setPhone] = useState(isPhone ? initialName : '')
  const [address, setAddress] = useState('')
  const [group, setGroup] = useState<CustomerGroup>('LE')
  const [allowCredit, setAllowCredit] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = Boolean(name.trim() && phone.trim() && address.trim())

  const save = async () => {
    if (!valid || busy) return
    setBusy(true)
    setError(null)
    try {
      const created = await customerService.create({
        name: name.trim(), phone: phone.trim(), address: address.trim(), group, contactPerson: '', note: '',
        // Khách vãng lai không được nợ tiền và không được nợ vỏ.
        credit: {
          allowCredit: group === 'VANG_LAI' ? false : allowCredit,
          creditLimit: 0,
          debtMode: 'TUNG_DON',
          collectionPeriodDays: group === 'LE' ? 30 : null,
          paymentDueDays: group === 'QUAN' ? 30 : null,
        },
        shell: { status: 'KHONG_CO', quantity: 0, condition: null, inspected: false, note: '' },
        agreedPrices: [],
      })
      const [saved] = (await orderService.searchCustomers(created.code)).filter((item) => item.id === created.id)
      if (!saved) throw new Error('Đã lưu khách nhưng chưa chọn được, hãy tìm lại theo tên.')
      onCreated(saved)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không tạo được khách.'))
      setBusy(false)
    }
  }

  const field = (key: string, label: string, value: string, set: (value: string) => void) => (
    <div className="space-y-1">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input id={`${id}-${key}`} value={value} onChange={(event) => set(event.target.value)} />
    </div>
  )

  return (
    <div role="group" aria-label="Khách mới" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {field('name', 'Tên khách', name, setName)}
        {field('phone', 'Số điện thoại', phone, setPhone)}
      </div>
      {field('address', 'Địa chỉ', address, setAddress)}
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          Nhóm
          <select
            className="h-9 rounded-md border border-input bg-background px-2"
            value={group}
            onChange={(event) => {
              const next = event.target.value as CustomerGroup
              setGroup(next)
              if (next === 'VANG_LAI') setAllowCredit(false)
            }}
          >
            <option value="LE">Khách lẻ (LE)</option>
            <option value="QUAN">Khách quán (QUAN)</option>
            <option value="VANG_LAI">Khách vãng lai (VANG_LAI)</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <Checkbox
            checked={group === 'VANG_LAI' ? false : allowCredit}
            disabled={group === 'VANG_LAI'}
            onCheckedChange={(value) => setAllowCredit(value === true)}
          />
          {group === 'VANG_LAI' ? 'Khách vãng lai không mua nợ' : 'Cho phép mua nợ'}
        </label>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="button" disabled={!valid || busy} onClick={() => void save()}>Lưu khách</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Hủy</Button>
      </div>
    </div>
  )
}
