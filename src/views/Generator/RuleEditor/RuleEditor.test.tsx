import { Theme } from '@radix-ui/themes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { selectSelectedRule, useGeneratorStore } from '@/store/generator'
import { createGeneratorData } from '@/test/factories/generator'

import { RuleEditor } from './RuleEditor'

// Monaco does not load in jsdom.
vi.mock('@/components/Monaco/ReactMonacoEditor', () => ({
  ReactMonacoEditor: () => null,
}))
vi.mock('@/components/Monaco/ConstrainedCodeEditor', () => ({
  ConstrainedCodeEditor: () => null,
}))
vi.mock('@/components/CodeSnippet', () => ({ CodeSnippet: () => null }))

function SelectedRuleEditor() {
  const rule = useGeneratorStore(selectSelectedRule)

  return rule ? <RuleEditor rule={rule} /> : null
}

beforeEach(() => {
  vi.stubGlobal('studio', {
    fs: {
      openFile: vi.fn().mockResolvedValue({
        type: 'data-file',
        data: { props: ['user'], data: [], total: 0 },
      }),
    },
  })
})

describe('RuleEditor', () => {
  it('keeps the new path when a rule is edited after its data file was renamed', async () => {
    useGeneratorStore.getState().setGeneratorFile(
      createGeneratorData({
        testData: { variables: [], files: [{ name: '/data/old.csv' }] },
        rules: [
          {
            id: 'rule',
            type: 'parameterization',
            enabled: true,
            filter: { path: '' },
            selector: { type: 'text', from: 'body', value: 'user' },
            value: {
              type: 'dataFileValue',
              fileName: '/data/old.csv',
              propertyName: 'user',
            },
          },
        ],
      })
    )
    useGeneratorStore.getState().setSelectedRuleId('rule')

    render(
      <QueryClientProvider client={new QueryClient()}>
        <Theme>
          <SelectedRuleEditor />
        </Theme>
      </QueryClientProvider>
    )

    act(() =>
      useGeneratorStore.getState().renameFileReferences({
        oldPath: '/data/old.csv',
        newPath: '/data/new.csv',
        isSaved: true,
      })
    )
    await userEvent.type(screen.getByLabelText(/Filter/), 'login')

    await waitFor(() =>
      expect(useGeneratorStore.getState().rules[0]).toMatchObject({
        filter: { path: 'login' },
        value: { fileName: '/data/new.csv' },
      })
    )
  })
})
