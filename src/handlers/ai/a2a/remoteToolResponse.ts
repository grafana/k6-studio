import { assertResponseOk } from './assertResponseOk'
import type { A2ASessionConfig } from './config'
import { buildA2AHeaders } from './helpers'

type RemoteToolPayload = {
  requestId: string
  chatId: string
} & ({ success: true; result: unknown } | { success: false; error: string })

export async function sendRemoteToolResponse(
  config: A2ASessionConfig,
  payload: RemoteToolPayload
): Promise<void> {
  const response = await fetch(`${config.baseUrl}/remote-tool-response`, {
    method: 'POST',
    headers: buildA2AHeaders(config),
    body: JSON.stringify(payload),
  })

  await assertResponseOk(
    response,
    config.bearerToken,
    'Failed to send remote tool response'
  )
}
