import log from 'electron-log/main'
import { z } from 'zod'

import { LOG_PREFIX } from './constants'
import { safeResponseText } from './helpers'
import {
  type AssistantTokenData,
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
 * Marks a refused session as expired. The stored tokens stay behind so the user
 * is asked to reconnect, not to connect for the first time.
 */
function expireSession(
  stackId: string,
  tokens: AssistantTokenData
): Promise<void> {
  log.info(LOG_PREFIX, 'Expiring refused assistant session for stack', stackId)

  return saveAssistantTokens(stackId, {
    ...tokens,
    expiresAt: 0,
    refreshExpiresAt: 0,
  })
}

/**
 * The server refused this session, which the stored expiry cannot show on its
 * own. Expire it so the connection stops reporting itself as live. Keep it if
 * its tokens replaced the refused one, or if the access token only ran out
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

  await expireSession(stackId, tokens)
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

    // A refused token never works again. Expire the session instead of leaving
    // its stored expiry to claim the user is still signed in.
    // An overlapping refresh may have saved newer tokens, so leave those alone.
    if (REFRESH_REJECTED_STATUSES.includes(response.status)) {
      const stored = await getAssistantTokens(stackId)

      if (stored?.refreshToken === tokens.refreshToken) {
        await expireSession(stackId, stored)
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

/**
 * Returns null only when no usable tokens are stored. A failed refresh throws,
 * so the caller can tell an outage from a session that has to be renewed.
 */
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

    throw error
  }
}
