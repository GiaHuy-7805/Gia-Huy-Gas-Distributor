import { useEffect, useState } from 'react'
import { FormField } from '../../../shared/components/FormField'
import { Button, Card, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { todayIsoDate } from '../../../shared/utils/date'
import { GRANULARITY_LABELS, RANGE_PRESETS, validateRange } from '../dateRange'
import type { Granularity, ReportFilter } from '../types'

interface ReportFilterBarProps {
  filter: ReportFilter
  onChange: (next: ReportFilter) => void
  /** Chỉ tab Doanh thu dùng cách nhóm ngày/tuần/tháng. */
  showGranularity: boolean
}

const GRANULARITIES: readonly Granularity[] = ['DAY', 'WEEK', 'MONTH']

/** Bộ lọc dùng chung cho mọi tab: khoảng ngày và nhóm khách. Giá trị nằm trong URL nên các tab luôn đồng bộ. */
export function ReportFilterBar({ filter, onChange, showGranularity }: ReportFilterBarProps) {
  const [from, setFrom] = useState(filter.range.from)
  const [to, setTo] = useState(filter.range.to)
  const error = validateRange({ from, to })

  useEffect(() => {
    setFrom(filter.range.from)
    setTo(filter.range.to)
  }, [filter.range.from, filter.range.to])

  const commit = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom)
    setTo(nextTo)
    if (validateRange({ from: nextFrom, to: nextTo }) === null) onChange({ ...filter, range: { from: nextFrom, to: nextTo } })
  }

  const today = todayIsoDate()

  return (
    <Card>
      <div className="space-y-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField id="report-from" label="Từ ngày" error={error ?? undefined}>
            {(a11y) => <Input {...a11y} type="date" value={from} max={to || undefined} onChange={(event) => commit(event.target.value, to)} />}
          </FormField>
          <FormField id="report-to" label="Đến ngày">
            {(a11y) => <Input {...a11y} type="date" value={to} min={from || undefined} onChange={(event) => commit(from, event.target.value)} />}
          </FormField>
          <FormField id="report-group" label="Nhóm khách" hint="Áp dụng cho Doanh thu và Công nợ.">
            {(a11y) => (
              <Select value={filter.group} onValueChange={(value) => onChange({ ...filter, group: value === 'LE' ? 'LE' : value === 'QUAN' ? 'QUAN' : 'ALL' })}>
                <SelectTrigger {...a11y}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả nhóm</SelectItem>
                  <SelectItem value="LE">Khách lẻ (LE)</SelectItem>
                  <SelectItem value="QUAN">Khách quán (QUAN)</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
          {showGranularity ? (
            <FormField id="report-granularity" label="Nhóm số liệu theo">
              {(a11y) => (
                <Select value={filter.granularity} onValueChange={(value) => onChange({ ...filter, granularity: GRANULARITIES.find((item) => item === value) ?? 'DAY' })}>
                  <SelectTrigger {...a11y}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GRANULARITIES.map((item) => (
                      <SelectItem key={item} value={item}>{GRANULARITY_LABELS[item]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chọn nhanh khoảng thời gian">
          <span className="text-sm text-muted-foreground">Chọn nhanh:</span>
          {RANGE_PRESETS.map((preset) => {
            const range = preset.range(today)
            const active = range.from === filter.range.from && range.to === filter.range.to
            return (
              <Button key={preset.id} size="sm" variant={active ? 'default' : 'outline'} aria-pressed={active} onClick={() => commit(range.from, range.to)}>
                {preset.label}
              </Button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
