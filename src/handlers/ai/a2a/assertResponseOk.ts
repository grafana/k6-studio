import { rejectCurrentAssistantSession } from './config'
import { safeResponseText } from './helpers'

/** Statuses that mean the session was refused, not that the call went badly. */
const REJECTED_STATUSES = [401, 403]

/**
 * Throws when an A2A call failed. Only the status tells a refused session from
 * a bad moment, so the decision to end the session belongs here rather than
 * with the error's reader.
 */
export async function assertResponseOk(
  response: Response,
  bearerToken: string,
  failureMessage: string
): Promise<void> {
  if (response.ok) {
    return
  }

  const text = await safeResponseText(response)

  if (REJECTED_STATUSES.includes(response.status)) {
    await rejectCurrentAssistantSession(bearerToken)
  }

  throw new Error(`${failureMessage} (${response.status}): ${text}`)
}
