import { getProfileData } from '@/handlers/auth/fs'

import { getValidAssistantTokens, rejectAssistantSession } from './tokenRefresh'

export interface A2AConfig {
  baseUrl: string
  agentId: string
  extensions: string
  bearerToken: string
}

export type A2ASessionConfig = Omit<A2AConfig, 'extensions'>

const AGENT_ID = 'grafana_assistant_k6_studio'
const REMOTE_TOOL_EXTENSION =
  'https://grafana.com/extensions/remote-tool-execution/v1'
const TOKEN_STREAMING_EXTENSION =
  'https://grafana.com/extensions/token-streaming/v1'

export async function getCurrentStackUrl(): Promise<string> {
  const profile = await getProfileData()
  const stackId = profile.profiles.currentStack

  if (!stackId) {
    throw new Error('No stack selected')
  }

  const stack = profile.profiles.stacks[stackId]

  if (!stack) {
    throw new Error(`Stack ${stackId} not found in profile`)
  }

  return stack.url
}

/** Ends the selected stack's session if the refused token belongs to it. */
export async function rejectCurrentAssistantSession(
  refusedAccessToken: string
): Promise<void> {
  const profile = await getProfileData()
  const stackId = profile.profiles.currentStack

  if (stackId) {
    await rejectAssistantSession(stackId, refusedAccessToken)
  }
}

export async function getA2AConfig(): Promise<A2AConfig> {
  const profile = await getProfileData()
  const stackId = profile.profiles.currentStack

  if (!stackId) {
    throw new Error(
      'No Grafana Cloud stack selected. Please sign in to Grafana Cloud first.'
    )
  }

  const tokens = await getValidAssistantTokens(stackId)

  if (!tokens) {
    throw new Error(
      'Not authenticated with Grafana Assistant. Please connect to Grafana Assistant first.'
    )
  }

  return {
    baseUrl: `${tokens.apiEndpoint}/api/cli/v1/a2a`,
    agentId: AGENT_ID,
    extensions: [REMOTE_TOOL_EXTENSION, TOKEN_STREAMING_EXTENSION].join(', '),
    bearerToken: tokens.accessToken,
  }
}
