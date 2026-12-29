import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { DEFAULT_PAPER_SIZE, PAPER_SIZES, type PaperSize, type PrintSettings } from '../types'

export interface PrintSettingsService {
  get(): Promise<PrintSettings>
}

const livePrintSettingsService: PrintSettingsService = {
  async get() {
    const profile = await apiRequest<{ paperSize?: string }>('/api/v1/settings/store-profile')
    const raw = profile.paperSize as PaperSize | undefined
    return { paperSize: raw && PAPER_SIZES.includes(raw) ? raw : DEFAULT_PAPER_SIZE }
  },
}

export const printSettingsService: PrintSettingsService = selectAdapter<PrintSettingsService>({
  mock: { get: async () => ({ paperSize: 'A5' }) },
  live: livePrintSettingsService,
})
