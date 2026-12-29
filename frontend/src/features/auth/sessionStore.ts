import { env } from '../../shared/config/env'

export const REFRESH_TOKEN_KEY = `GiaHuyGas.auth.refreshToken.${env.useMock ? 'mock' : 'live'}`

let accessToken: string | null = null

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

function writeStorage(value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(REFRESH_TOKEN_KEY)
    else window.localStorage.setItem(REFRESH_TOKEN_KEY, value)
  } catch {
  }
}

export const sessionStore = {
  getAccessToken: (): string | null => accessToken,
  getRefreshToken: (): string | null => readStorage(),
  setTokens(tokens: { accessToken: string; refreshToken: string }): void {
    accessToken = tokens.accessToken
    writeStorage(tokens.refreshToken)
  },
  clear(): void {
    accessToken = null
    writeStorage(null)
  },
}
