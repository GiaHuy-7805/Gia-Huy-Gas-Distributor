import { ApiError } from '../../../shared/api/ApiError'
import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { DEMO_BRANDS, DEMO_CATEGORIES, buildRealisticProducts } from '../../../shared/mocks/realisticDemoData'
import type { CatalogInput, CatalogItem, CatalogListParams, CatalogService, PageResult, WarehouseCode } from '../types'

/**
 * DỮ LIỆU DEMO (VITE_USE_MOCK=true): chỉ minh họa, không phải số liệu thực của Gas Gia Huy.
 * Lưu trong bộ nhớ, mất khi tải lại trang. Loại hàng/thương hiệu ở đây không phải danh sách cố định.
 */
const LATENCY_MS = 250

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

/** So sánh không phân biệt hoa/thường và dấu tiếng Việt. */
function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function seed(
  id: string,
  code: string,
  name: string,
  description: string,
  productCount: number,
  status: CatalogItem['status'] = 'ACTIVE',
  updatedAt = '2026-11-20T03:00:00Z',
): CatalogItem {
  return { id, code, name, description, status, productCount, updatedAt }
}

const stored = (item: CatalogItem, warehouse: WarehouseCode): CatalogItem => ({ ...item, warehouse })

const realisticProducts = SEED_SAMPLE_DATA ? [] : buildRealisticProducts()

export const MOCK_CATEGORIES: CatalogItem[] = SEED_SAMPLE_DATA
  ? [
      stored(seed('cat-1', 'GAS_LON', 'Gas lớn', 'Gas bình cỡ lớn, có vỏ thu hồi (BR-02).', 3), 'KHO_GAS'),
      stored(seed('cat-2', 'GAS_NHO', 'Gas nhỏ', 'Gas bình cỡ nhỏ, có vỏ thu hồi (BR-02).', 2), 'KHO_GAS'),
      stored(seed('cat-3', 'GAO', 'Gạo', 'Gạo bán theo bao hoặc theo ký.', 4), 'KHO_GAO'),
      stored(seed('cat-4', 'NUOC', 'Nước', 'Nước uống đóng bình hoặc đóng chai.', 2), 'KHO_NUOC'),
      stored(seed('cat-5', 'PHU_KIEN', 'Phụ kiện gas', 'Van, dây dẫn, bếp. Chưa có sản phẩm nào dùng.', 0, 'INACTIVE', '2026-10-02T03:00:00Z'), 'KHO_GAS'),
    ]
  : DEMO_CATEGORIES.map((cat) =>
      stored(
        seed(cat.id, cat.code, cat.name, cat.description, realisticProducts.filter((p) => p.categoryId === cat.id).length),
        cat.warehouse,
      ),
    )

export const MOCK_BRANDS: CatalogItem[] = SEED_SAMPLE_DATA
  ? [
      seed('br-1', 'PETROLIMEX', 'Petrolimex Gas', 'Nhà cung cấp gas bình, nhập theo đợt.', 3),
      seed('br-2', 'SAIGON_PETRO', 'Saigon Petro', 'Nhà cung cấp gas bình.', 2),
      seed('br-3', 'ELF', 'Elf Gas', 'Gas bình nhãn Elf.', 1),
      seed('br-4', 'SHELL', 'Shell Gas', 'Gas bình nhãn Shell.', 1),
      seed('br-5', 'TOTAL', 'Total Gas', 'Ngừng nhập từ đầu năm; chưa có sản phẩm dùng.', 0, 'INACTIVE', '2026-09-15T03:00:00Z'),
      seed('br-6', 'PACIFIC', 'Pacific Petro', 'Gas bình nhãn Pacific.', 1),
      seed('br-7', 'LAVIE', 'Lavie', 'Nước uống đóng bình/chai.', 1),
      seed('br-8', 'AQUAFINA', 'Aquafina', 'Nước uống đóng chai.', 1),
      seed('br-9', 'VINH_HAO', 'Vĩnh Hảo', 'Nước khoáng đóng chai.', 0),
      seed('br-10', 'LOC_TROI', 'Lộc Trời', 'Gạo đóng bao.', 2),
      seed('br-11', 'CO_MAY', 'Cỏ May', 'Gạo đóng bao.', 1),
      seed('br-12', 'GAO_QUE', 'Gạo Quê', 'Gạo lẻ theo ký. Chưa có sản phẩm dùng.', 0),
    ]
  : DEMO_BRANDS.map((br) =>
      seed(br.id, br.code, br.name, br.description, realisticProducts.filter((p) => p.brandId === br.id).length),
    )

function duplicateError(field: 'code' | 'name', label: string): ApiError {
  return new ApiError({
    status: 409,
    code: 'DUPLICATE',
    message: `${label} đã tồn tại.`,
    fieldErrors: { [field]: `${label} đã tồn tại.` },
  })
}

function notFoundError(): ApiError {
  return new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Mục này không còn tồn tại. Hãy tải lại danh sách.' })
}

/** Mô phỏng hành vi dự kiến của backend: trùng mã/tên → 409 theo trường; xóa mục đang được dùng → 409. */
export function createMockCatalogService(
  initial: readonly CatalogItem[],
  noun: string,
  options: { requiresWarehouse?: boolean } = {},
): CatalogService {
  let items: CatalogItem[] = initial.map((item) => ({ ...item }))
  let sequence = 1000

  const assertUnique = (input: CatalogInput, ignoreId?: string) => {
    const code = normalize(input.code)
    const name = normalize(input.name)
    for (const item of items) {
      if (item.id === ignoreId) continue
      if (normalize(item.code) === code) throw duplicateError('code', 'Mã')
      if (normalize(item.name) === name) throw duplicateError('name', `Tên ${noun}`)
    }
  }

  return {
    async list(params: CatalogListParams, signal?: AbortSignal): Promise<PageResult<CatalogItem>> {
      await sleep(LATENCY_MS, signal)
      const keyword = normalize(params.search)
      const filtered = items
        .filter((item) => params.status === 'ALL' || item.status === params.status)
        .filter((item) => !keyword || normalize(`${item.code} ${item.name} ${item.description}`).includes(keyword))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      const pageCount = Math.max(1, Math.ceil(filtered.length / params.pageSize))
      const page = Math.min(Math.max(1, params.page), pageCount)
      const start = (page - 1) * params.pageSize
      return {
        items: filtered.slice(start, start + params.pageSize).map((item) => ({ ...item })),
        total: filtered.length,
        page,
        pageSize: params.pageSize,
      }
    },

    async create(input) {
      await sleep(LATENCY_MS)
      assertUnique(input)
      if (options.requiresWarehouse && !input.warehouse) {
        throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ.', fieldErrors: { warehouse: 'Chọn kho.' } })
      }
      sequence += 1
      const created: CatalogItem = {
        id: `mock-${sequence}`,
        ...input,
        productCount: 0,
        updatedAt: new Date().toISOString(),
      }
      items = [...items, created]
      return { ...created }
    },

    async update(id, input) {
      await sleep(LATENCY_MS)
      const current = items.find((item) => item.id === id)
      if (!current) throw notFoundError()
      // Mã định danh được khóa khi mục đang được sản phẩm sử dụng.
      if (current.productCount > 0 && normalize(input.code) !== normalize(current.code)) {
        throw new ApiError({
          status: 409,
          code: 'IN_USE',
          message: `Không đổi mã vì đang có ${current.productCount} sản phẩm sử dụng.`,
          fieldErrors: { code: `Không đổi mã vì đang có ${current.productCount} sản phẩm sử dụng.` },
        })
      }
      assertUnique(input, id)
      if (input.warehouse !== undefined && input.warehouse !== current.warehouse) {
        throw new ApiError({ status: 409, code: 'WAREHOUSE_LOCKED', message: 'Kho của loại hàng được gắn cố định, không đổi được.' })
      }
      const updated: CatalogItem = { ...current, ...input, warehouse: current.warehouse, updatedAt: new Date().toISOString() }
      items = items.map((item) => (item.id === id ? updated : item))
      return { ...updated }
    },

    async remove(id) {
      await sleep(LATENCY_MS)
      const current = items.find((item) => item.id === id)
      if (!current) throw notFoundError()
      if (current.productCount > 0) {
        throw new ApiError({
          status: 409,
          code: 'IN_USE',
          message: `Không thể xóa: đang có ${current.productCount} sản phẩm sử dụng ${noun} này.`,
        })
      }
      items = items.filter((item) => item.id !== id)
    },
  }
}
