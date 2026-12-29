export type AssistantErrorCategory =
  | 'auth-expired'
  | 'context-exceeded'
  | 'quota-exceeded'
  | 'network'
  | 'unknown'

export interface AssistantErrorInfo {
  category: AssistantErrorCategory
  message: string
}

export function classifyError(message: string): AssistantErrorInfo {
  const lowerMessage = message.toLowerCase()

  if (
    lowerMessage.includes('failed to fetch') ||
    lowerMessage.includes('fetch failed')
  ) {
    return { category: 'network', message }
  }

  if (
    lowerMessage.includes('prompt is too long') ||
    lowerMessage.includes('context_window_exceeded')
  ) {
    return { category: 'context-exceeded', message }
  }

  if (
    /limit.*reached/i.test(message) ||
    lowerMessage.includes('quota exceeded')
  ) {
    return { category: 'quota-exceeded', message }
  }

  if (
    /(request failed|remote tool response) \((401|403)\)/i.test(message) ||
    /token refresh failed \((400|401|403)\)/i.test(message) ||
    lowerMessage.includes('not authenticated') ||
    lowerMessage.includes('refresh token has expired')
  ) {
    return { category: 'auth-expired', message }
  }

  return { category: 'unknown', message }
}
