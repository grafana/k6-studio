import log from 'electron-log/main'
import { z } from 'zod'

import { LOG_PREFIX } from './constants'
import { safeResponseText } from './helpers'
import {
  type AssistantTokenData,
  clearAssistantTokens,
  getAssistantTokenExpiry,
  getAssistantTokens,
  mapTokenResponse,
  saveAssistantTokens,
} from './tokenStore'
import type { AssistantConnection } from './types'

const REFRESH_THRESHOLD_MS = 5 * 60 * 1000 // 5 minutes

/** Statuses that mean the refresh token itself was refused, not a bad moment. */
const REFRESH_REJECTED_STATUSES = [400, 401, 403]

const RefreshResponseSchema = z.object({
  data: z.object({
    token: z.string(),
    refresh_token: z.string(),
    expires_at: z.string(),
    refresh_expires_at: z.string(),
  }),
})

export function isTokenExpiringSoon(tokens: AssistantTokenData): boolean {
  return Date.now() + REFRESH_THRESHOLD_MS >= tokens.expiresAt
}

export function isRefreshTokenExpired(tokens: {
  refreshExpiresAt: number
}): boolean {
  return Date.now() >= tokens.refreshExpiresAt
}

/**
 * Stored tokens whose refresh token has expired cannot be renewed, so the user
 * has to connect again. Callers gate on this rather than on the tokens merely
 * being present.
 */
export async function getAssistantConnection(
  stackId: string
): Promise<AssistantConnection> {
  const expiry = await getAssistantTokenExpiry(stackId)

  if (!expiry) {
    return 'disconnected'
  }

  return isRefreshTokenExpired(expiry) ? 'expired' : 'connected'
}

/**
 * The server refused this session, which the stored expiry cannot show on its
 * own. Drop the tokens so the connection stops reporting itself as live. Keep
 * them if they replaced the refused token, or if the access token only ran out
 * during a long run and can still be refreshed.
 */
export async function rejectAssistantSession(
  stackId: string,
  refusedAccessToken: string
): Promise<void> {
  const tokens = await getAssistantTokens(stackId)

  if (
    tokens?.accessToken !== refusedAccessToken ||
    Date.now() >= tokens.expiresAt
  ) {
    return
  }

  log.info(LOG_PREFIX, 'Dropping refused assistant session for stack', stackId)

  await clearAssistantTokens(stackId)
}

export async function refreshAndSaveTokens(
  stackId: string,
  tokens: AssistantTokenData
): Promise<AssistantTokenData> {
  if (isRefreshTokenExpired(tokens)) {
    throw new Error(
      'Assistant refresh token has expired. Please re-authenticate with Grafana Assistant.'
    )
  }

  log.info(LOG_PREFIX, 'Refreshing assistant token for stack', stackId)

  const response = await fetch(
    `${tokens.apiEndpoint}/api/cli/v1/auth/refresh`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: tokens.refreshToken }),
    }
  )

  if (!response.ok) {
    const text = await safeResponseText(response)

    // A refused token never works again. Drop it so the session reads as gone
    // instead of leaving its stored expiry to claim the user is still signed in.
    // An overlapping refresh may have saved newer tokens, so leave those alone.
    if (REFRESH_REJECTED_STATUSES.includes(response.status)) {
      const stored = await getAssistantTokens(stackId)

      if (stored?.refreshToken === tokens.refreshToken) {
        await clearAssistantTokens(stackId)
      }
    }

    throw new Error(
      `Assistant token refresh failed (${response.status}): ${text}`
    )
  }

  const body = RefreshResponseSchema.parse(await response.json())
  const refreshedTokens = mapTokenResponse(body.data, tokens.apiEndpoint)

  await saveAssistantTokens(stackId, refreshedTokens)

  return refreshedTokens
}

export async function getValidAssistantTokens(
  stackId: string
): Promise<AssistantTokenData | null> {
  const tokens = await getAssistantTokens(stackId)

  if (!tokens) {
    return null
  }

  if (!isTokenExpiringSoon(tokens)) {
    return tokens
  }

  try {
    return await refreshAndSaveTokens(stackId, tokens)
  } catch (error) {
    log.error(LOG_PREFIX, 'Failed to refresh assistant token:', error)
    if (Date.now() < tokens.expiresAt) {
      return tokens
    }

    return null
  }
}
