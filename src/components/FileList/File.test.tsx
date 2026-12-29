import { Theme } from '@radix-ui/themes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { File } from './File'
import { FileItem } from './types'

const renameFile = vi.fn()
const getFileReferences = vi.fn()
const file: FileItem = {
  type: 'recording',
  fileName: 'recording.har',
  displayName: 'recording',
  path: '/recordings/recording.har',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('studio', {
    ui: { renameFile },
    workspace: { getFileReferences },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function openInlineEditor() {
  await userEvent.pointer({
    keys: '[MouseRight]',
    target: screen.getByRole('link', { name: 'recording' }),
  })
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }))

  return screen.findByRole('textbox')
}

describe('File', () => {
  it('ignores the reference check when the rename was canceled first', async () => {
    const check = Promise.withResolvers<{
      references: string[]
      referencedBy: string[]
    }>()
    getFileReferences.mockReturnValue(check.promise)
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Theme>
          <MemoryRouter>
            <File file={file} isSelected={false} />
          </MemoryRouter>
        </Theme>
      </QueryClientProvider>
    )
    await userEvent.type(await openInlineEditor(), '-renamed{Enter}{Escape}')

    await act(async () => {
      check.resolve({ references: [], referencedBy: ['/generators/test.k6g'] })
      // React Query notifies its observers in a timeout.
      await new Promise((resolve) => setTimeout(resolve))
    })
    await openInlineEditor()

    expect(getFileReferences).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Update references')).toBeNull()
  })
})
