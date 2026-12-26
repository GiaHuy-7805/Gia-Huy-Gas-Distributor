import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { LinkCompatibilityInput, PartRole, SparePartItem, StoveCatalog, StoveItem } from '../types'

export interface StoveService {
  getCatalog(): Promise<StoveCatalog>
  linkCompatibility(input: LinkCompatibilityInput): Promise<StoveCatalog>
  unlinkCompatibility(params: { partProductId: string; stoveProductId?: string; universal?: boolean }): Promise<StoveCatalog>
}

const liveStoveService: StoveService = {
  getCatalog: () => apiRequest<StoveCatalog>('/api/v1/stoves'),
  linkCompatibility: (input) =>
    apiRequest<StoveCatalog>('/api/v1/stoves/compatibilities', { method: 'POST', body: input }),
  unlinkCompatibility: ({ partProductId, stoveProductId, universal }) =>
    apiRequest<StoveCatalog>('/api/v1/stoves/compatibilities', {
      method: 'DELETE',
      query: {
        partProductId,
        stoveProductId: stoveProductId || undefined,
        universal: universal ? 'true' : 'false',
      },
    }),
}

function buildInitialMockCatalog(): StoveCatalog {
  const stoves: StoveItem[] = [
    {
      id: 'st-rn-360',
      code: 'BEP-RN-360',
      name: 'Bếp gas đôi Rinnai RV-360(G)N mặt men',
      brandId: 'br-rinnai',
      brandName: 'Rinnai',
      unit: 'cái',
      currentPrice: 1_150_000,
      stockFull: 6,
      effectiveMinStock: 3,
      status: 'DANG_KINH_DOANH',
      description: 'Bếp gas đôi dương mặt phủ men chống dính, đánh lửa Magneto, đầu đốt gang bền bỉ.',
      dedicatedParts: [
        {
          id: 'lk-md-rn360',
          code: 'LK-MD-RN360',
          name: 'Miếng đồng (mâm chia lửa) Rinnai RV-360 / RV-260',
          brandName: 'Rinnai',
          unit: 'cái',
          currentPrice: 95_000,
          stockFull: 22,
          effectiveMinStock: 10,
          status: 'DANG_KINH_DOANH',
          partRole: 'MAM_CHIA_LUA',
          isUniversal: false,
          note: 'Lắp chuẩn họng đốt Rinnai RV-360',
        },
        {
          id: 'lk-dieu-rn',
          code: 'LK-DIEU-RN',
          name: 'Điếu inox bếp dương Rinnai (trái / phải)',
          brandName: 'Rinnai',
          unit: 'cái',
          currentPrice: 65_000,
          stockFull: 18,
          effectiveMinStock: 10,
          status: 'DANG_KINH_DOANH',
          partRole: 'DIEU_BEP',
          isUniversal: false,
          note: 'Điếu inox dài/ngắn đúng kích thước RV-360',
        },
      ],
      universalPartCount: 4,
    },
    {
      id: 'st-nm-601',
      code: 'BEP-NM-601',
      name: 'Bếp gas đôi Namilux NA-601ASM mặt inox',
      brandId: 'br-namilux',
      brandName: 'Namilux',
      unit: 'cái',
      currentPrice: 690_000,
      stockFull: 8,
      effectiveMinStock: 3,
      status: 'DANG_KINH_DOANH',
      description: 'Bếp gas đôi dương mặt inox chống gỉ, công nghệ Nhật Bản, tiết kiệm gas.',
      dedicatedParts: [
        {
          id: 'lk-md-nm601',
          code: 'LK-MD-NM601',
          name: 'Mâm chia lửa hợp kim Namilux NA-601 / Sunhouse',
          brandName: 'Namilux',
          unit: 'cái',
          currentPrice: 55_000,
          stockFull: 24,
          effectiveMinStock: 10,
          status: 'DANG_KINH_DOANH',
          partRole: 'MAM_CHIA_LUA',
          isUniversal: false,
          note: 'Mâm chia lửa hợp kim chuẩn NA-601',
        },
      ],
      universalPartCount: 4,
    },
    {
      id: 'st-cn-5a1',
      code: 'BEP-CN-5A1',
      name: 'Bếp gas công nghiệp khò Wonderful 5A1',
      brandId: 'br-wonderful',
      brandName: 'Wonderful',
      unit: 'cái',
      currentPrice: 750_000,
      stockFull: 7,
      effectiveMinStock: 3,
      status: 'DANG_KINH_DOANH',
      description: 'Bếp khò cao áp gang đúc chuyên dụng cho quán ăn, nhà hàng, nấu tiệc.',
      dedicatedParts: [
        {
          id: 'lk-dieu-cn5a1',
          code: 'LK-DIEU-CN5A1',
          name: 'Điếu gang đúc + hoa sen bếp khò công nghiệp 5A1',
          brandName: 'Wonderful',
          unit: 'bộ',
          currentPrice: 120_000,
          stockFull: 14,
          effectiveMinStock: 10,
          status: 'DANG_KINH_DOANH',
          partRole: 'DIEU_BEP',
          isUniversal: false,
          note: 'Cụm điếu gang + bát sen bếp khò 5A1',
        },
      ],
      universalPartCount: 4,
    },
  ]

  const parts: SparePartItem[] = [
    {
      id: 'lk-md-rn360',
      code: 'LK-MD-RN360',
      name: 'Miếng đồng (mâm chia lửa) Rinnai RV-360 / RV-260',
      brandId: 'br-rinnai',
      brandName: 'Rinnai',
      unit: 'cái',
      currentPrice: 95_000,
      stockFull: 22,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Mâm chia lửa đồng thau nguyên khối lắp vừa bếp Rinnai RV-360, RV-260.',
      partRole: 'MAM_CHIA_LUA',
      isUniversal: false,
      note: 'Lắp chuẩn họng đốt Rinnai RV-360',
      compatibleStoveIds: ['st-rn-360'],
      compatibleStoveNames: ['Bếp gas đôi Rinnai RV-360(G)N mặt men'],
    },
    {
      id: 'lk-dieu-rn',
      code: 'LK-DIEU-RN',
      name: 'Điếu inox bếp dương Rinnai (trái / phải)',
      brandId: 'br-rinnai',
      brandName: 'Rinnai',
      unit: 'cái',
      currentPrice: 65_000,
      stockFull: 18,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Ống điếu inox không gỉ chịu nhiệt cao dành cho bếp gas dương Rinnai.',
      partRole: 'DIEU_BEP',
      isUniversal: false,
      note: 'Điếu inox dài/ngắn đúng kích thước RV-360',
      compatibleStoveIds: ['st-rn-360'],
      compatibleStoveNames: ['Bếp gas đôi Rinnai RV-360(G)N mặt men'],
    },
    {
      id: 'lk-md-nm601',
      code: 'LK-MD-NM601',
      name: 'Mâm chia lửa hợp kim Namilux NA-601 / Sunhouse',
      brandId: 'br-namilux',
      brandName: 'Namilux',
      unit: 'cái',
      currentPrice: 55_000,
      stockFull: 24,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Đầu đốt hợp kim chịu nhiệt lắp vừa bếp đôi dương Namilux & Sunhouse.',
      partRole: 'MAM_CHIA_LUA',
      isUniversal: false,
      note: 'Mâm chia lửa hợp kim chuẩn NA-601',
      compatibleStoveIds: ['st-nm-601'],
      compatibleStoveNames: ['Bếp gas đôi Namilux NA-601ASM mặt inox'],
    },
    {
      id: 'lk-dieu-cn5a1',
      code: 'LK-DIEU-CN5A1',
      name: 'Điếu gang đúc + hoa sen bếp khò công nghiệp 5A1',
      brandId: 'br-wonderful',
      brandName: 'Wonderful',
      unit: 'bộ',
      currentPrice: 120_000,
      stockFull: 14,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Cụm điếu gang và bát chia lửa bếp khò cao áp 5A1 cho quán ăn.',
      partRole: 'DIEU_BEP',
      isUniversal: false,
      note: 'Cụm điếu gang + bát sen bếp khò 5A1',
      compatibleStoveIds: ['st-cn-5a1'],
      compatibleStoveNames: ['Bếp gas công nghiệp khò Wonderful 5A1'],
    },
    {
      id: 'lk-kieng-5c',
      code: 'LK-KIENG-5C',
      name: 'Kiềng bếp gas dương 5 chân tráng men (dùng chung)',
      brandId: 'br-wonderful',
      brandName: 'Wonderful',
      unit: 'cái',
      currentPrice: 35_000,
      stockFull: 35,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Kiềng thép tráng men 5 chân tiêu chuẩn lắp vừa hầu hết bếp gas dương.',
      partRole: 'KIENG_BEP',
      isUniversal: true,
      note: 'Lắp vừa hầu hết bếp gas dương 5 chân phổ thông',
      compatibleStoveIds: [],
      compatibleStoveNames: [],
    },
    {
      id: 'lk-nut-8mm',
      code: 'LK-NUT-8MM',
      name: 'Nút vặn bếp gas nhựa chịu nhiệt trục 8mm',
      brandId: 'br-wonderful',
      brandName: 'Wonderful',
      unit: 'cái',
      currentPrice: 18_000,
      stockFull: 45,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Núm vặn bật bếp lỗ trục bán nguyệt 8mm dùng chung nhiều dòng bếp.',
      partRole: 'NUT_VAN',
      isUniversal: true,
      note: 'Trục bán nguyệt 8mm phổ thông',
      compatibleStoveIds: [],
      compatibleStoveNames: [],
    },
    {
      id: 'lk-van-nm',
      code: 'LK-VAN-NM',
      name: 'Van điều áp tự ngắt an toàn Namilux NA-336S',
      brandId: 'br-namilux',
      brandName: 'Namilux',
      unit: 'cái',
      currentPrice: 240_000,
      stockFull: 18,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Van giảm áp có cầu chì tự ngắt gas khi tuột/đứt dây, an toàn tuyệt đối.',
      partRole: 'VAN_DAY_GAS',
      isUniversal: true,
      note: 'Dùng cho mọi bình gas 12kg dân dụng & bếp gas đôi',
      compatibleStoveIds: [],
      compatibleStoveNames: [],
    },
    {
      id: 'lk-day-thep',
      code: 'LK-DAY-THEP',
      name: 'Dây dẫn gas lõi thép chống chuột 1.5m + cổ dê',
      brandId: 'br-namilux',
      brandName: 'Namilux',
      unit: 'bộ',
      currentPrice: 85_000,
      stockFull: 30,
      effectiveMinStock: 10,
      status: 'DANG_KINH_DOANH',
      description: 'Dây dẫn gas cao su 3 lớp lõi thép chống chuột cắn kèm 2 cổ dê inox.',
      partRole: 'VAN_DAY_GAS',
      isUniversal: true,
      note: 'Dây nối chuẩn phi 9mm cho mọi bếp gas',
      compatibleStoveIds: [],
      compatibleStoveNames: [],
    },
  ]

  return { stoves, parts }
}

let mockCatalog: StoveCatalog = buildInitialMockCatalog()

const mockStoveService: StoveService = {
  getCatalog: async () => mockCatalog,
  linkCompatibility: async (input) => {
    const part = mockCatalog.parts.find((p) => p.id === input.partProductId)
    if (!part) return mockCatalog
    const role: PartRole = input.partRole || part.partRole
    if (input.isUniversal) {
      mockCatalog = {
        ...mockCatalog,
        parts: mockCatalog.parts.map((p) => (p.id === part.id ? { ...p, isUniversal: true, partRole: role, note: input.note ?? p.note } : p)),
      }
    } else if (input.stoveProductId) {
      const stove = mockCatalog.stoves.find((s) => s.id === input.stoveProductId)
      if (stove && !stove.dedicatedParts.some((d) => d.id === part.id)) {
        mockCatalog = {
          stoves: mockCatalog.stoves.map((s) =>
            s.id === stove.id
              ? {
                  ...s,
                  dedicatedParts: [
                    ...s.dedicatedParts,
                    {
                      id: part.id,
                      code: part.code,
                      name: part.name,
                      brandName: part.brandName,
                      unit: part.unit,
                      currentPrice: part.currentPrice,
                      stockFull: part.stockFull,
                      effectiveMinStock: part.effectiveMinStock,
                      status: part.status,
                      partRole: role,
                      isUniversal: false,
                      note: input.note ?? '',
                    },
                  ],
                }
              : s,
          ),
          parts: mockCatalog.parts.map((p) =>
            p.id === part.id
              ? {
                  ...p,
                  partRole: role,
                  compatibleStoveIds: [...p.compatibleStoveIds, stove.id],
                  compatibleStoveNames: [...p.compatibleStoveNames, stove.name],
                }
              : p,
          ),
        }
      }
    }
    return mockCatalog
  },
  unlinkCompatibility: async ({ partProductId, stoveProductId, universal }) => {
    if (universal) {
      mockCatalog = {
        ...mockCatalog,
        parts: mockCatalog.parts.map((p) => (p.id === partProductId ? { ...p, isUniversal: false } : p)),
      }
    } else if (stoveProductId) {
      mockCatalog = {
        stoves: mockCatalog.stoves.map((s) =>
          s.id === stoveProductId
            ? { ...s, dedicatedParts: s.dedicatedParts.filter((d) => d.id !== partProductId) }
            : s,
        ),
        parts: mockCatalog.parts.map((p) => {
          if (p.id !== partProductId) return p
          const idx = p.compatibleStoveIds.indexOf(stoveProductId)
          if (idx < 0) return p
          return {
            ...p,
            compatibleStoveIds: p.compatibleStoveIds.filter((_, i) => i !== idx),
            compatibleStoveNames: p.compatibleStoveNames.filter((_, i) => i !== idx),
          }
        }),
      }
    }
    return mockCatalog
  },
}

export const stoveService: StoveService = selectAdapter<StoveService>({
  mock: mockStoveService,
  live: liveStoveService,
})
