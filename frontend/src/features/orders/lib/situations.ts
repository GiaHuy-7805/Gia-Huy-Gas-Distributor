import type { ContainerSituation, Customer, SituationEffect } from '../types'
import { formatVnd } from '../../../shared/utils/format'

export interface SituationInfo {
  code: ContainerSituation
  /** Nhãn ngắn cho nút chọn. */
  shortLabel: string
  title: string
  /** Khách thuộc nhóm nào thì tình huống này thường dùng. */
  audience: 'OLD' | 'NEW'
  /** Một câu giải thích nghiệp vụ hiện cạnh lựa chọn. */
  explanation: string
}

/** Nguồn: Business rules mục 2 (V1–V4), BR-05, BR-05b. */
export const CONTAINER_SITUATIONS: Record<ContainerSituation, SituationInfo> = {
  V1: {
    code: 'V1',
    shortLabel: 'Đổi vỏ',
    title: 'Khách cũ đổi vỏ',
    audience: 'OLD',
    explanation: 'Khách trả vỏ rỗng, nhận bình đầy. Thu giá gas; vỏ rỗng trong kho tăng.',
  },
  V2: {
    code: 'V2',
    shortLabel: 'Mượn vỏ',
    title: 'Khách mượn vỏ (chưa trả vỏ)',
    audience: 'OLD',
    explanation: 'Thu giá gas, không cọc. Ghi nhận khách đang nợ vỏ để thu hồi sau.',
  },
  V3: {
    code: 'V3',
    shortLabel: 'Mua bình mới',
    title: 'Khách mới chưa có vỏ',
    audience: 'NEW',
    explanation: 'Thu giá gas cộng tiền cọc vỏ. Khách giữ vỏ; cọc là khoản phải hoàn, không phải doanh thu.',
  },
  V4: {
    code: 'V4',
    shortLabel: 'Có vỏ sẵn',
    title: 'Khách mới đã có vỏ dùng được',
    audience: 'NEW',
    explanation: 'Nhận vỏ khách mang đến (không phân biệt thương hiệu), không thu cọc. Vỏ hỏng không được nhận.',
  },
}

export const SITUATION_ORDER: readonly ContainerSituation[] = ['V1', 'V2', 'V3', 'V4']

export const DEFECTIVE_CONTAINER_NOTE =
  'Vỏ khách mang đến không đạt (hỏng, rỉ hoặc hết hạn kiểm định) nên không nhận; xử lý như V3.'
export const NOT_BROUGHT_CONTAINER_NOTE = 'Khách có vỏ nhưng chưa mang theo; xử lý như V2, thu lại vỏ sau.'

/** Tình huống gợi ý ban đầu: khách mới → V3, khách cũ → V1. Nhân viên vẫn đổi được. */
export function getDefaultSituation(customer: Pick<Customer, 'isNew'>): ContainerSituation {
  return customer.isNew ? 'V3' : 'V1'
}

/** Ảnh hưởng của một dòng lên vỏ và cọc. `depositPerUnit` lấy từ cấu hình cọc theo loại bình. */
export function getSituationEffect(
  situation: ContainerSituation | null,
  quantity: number,
  depositPerUnit: number,
): SituationEffect {
  const qty = Number.isInteger(quantity) && quantity > 0 ? quantity : 0
  switch (situation) {
    case 'V1':
    case 'V4':
      return { emptiesReceived: qty, containerDebtDelta: 0, deposit: 0 }
    case 'V2':
      return { emptiesReceived: 0, containerDebtDelta: qty, deposit: 0 }
    case 'V3':
      return { emptiesReceived: 0, containerDebtDelta: 0, deposit: qty * depositPerUnit }
    default:
      return { emptiesReceived: 0, containerDebtDelta: 0, deposit: 0 }
  }
}

/** Các dòng mô tả tác động tiền/vỏ để hiện ngay dưới lựa chọn. */
export function describeSituationEffect(
  situation: ContainerSituation,
  quantity: number,
  depositPerUnit: number,
): string[] {
  const effect = getSituationEffect(situation, quantity, depositPerUnit)
  switch (situation) {
    case 'V1':
      return ['Thu giá gas', `Nhận ${effect.emptiesReceived} vỏ rỗng · kho vỏ rỗng +${effect.emptiesReceived}`]
    case 'V2':
      return ['Thu giá gas, không cọc', `Khách nợ vỏ +${effect.containerDebtDelta}`]
    case 'V3':
      return [
        `Thu giá gas + cọc vỏ ${formatVnd(effect.deposit)}`,
        'Cọc là khoản phải hoàn cho khách, không tính vào doanh thu',
      ]
    case 'V4':
      return ['Thu giá gas, không cọc', `Nhận ${effect.emptiesReceived} vỏ khách mang đến · kho vỏ rỗng +${effect.emptiesReceived}`]
  }
}

/** Cảnh báo mềm khi tình huống lệch với loại khách; không chặn vì backend là nơi quyết định cuối cùng. */
export function getSituationMismatchWarning(
  situation: ContainerSituation,
  customer: Pick<Customer, 'isNew'>,
): string | null {
  if (situation === 'V1' && customer.isNew) {
    return 'Khách mới chưa có vỏ để đổi. Chọn V3 (chưa có vỏ) hoặc V4 (có vỏ mang đến).'
  }
  if (situation === 'V4' && !customer.isNew) {
    return 'V4 dành cho khách mới mang vỏ đến. Khách này đã có lịch sử mua — kiểm tra lại tình huống.'
  }
  return null
}
