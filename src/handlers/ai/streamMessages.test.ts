import { streamText } from 'ai'
import { expect, it, vi } from 'vitest'

import { GrafanaAssistantLanguageModel } from './grafanaAssistantProvider'
import { streamMessages } from './streamMessages'
import { AiHandler } from './types'

vi.mock('./a2a/config', () => ({
  getA2AConfig: () =>
    Promise.reject(new Error('Not authenticated with Grafana Assistant.')),
  rejectCurrentAssistantSession: vi.fn(),
}))

it('forwards the error message so the renderer can classify it', async () => {
  const send = vi.fn()
  const response = streamText({
    model: new GrafanaAssistantLanguageModel(),
    prompt: 'hello',
    onError: () => {},
    providerOptions: { grafanaAssistant: { chatId: 'chat-1' } },
  })

  await streamMessages(
    { send } as unknown as Electron.WebContents,
    response,
    'request-1'
  )

  expect(send).toHaveBeenCalledWith(AiHandler.StreamChatChunk, {
    id: 'request-1',
    chunk: {
      type: 'error',
      errorText: 'Not authenticated with Grafana Assistant.',
    },
  })
})
