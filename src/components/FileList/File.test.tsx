import { Theme } from '@radix-ui/themes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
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

  // The editor selects its text a frame after it opens.
  const input = await screen.findByRole('textbox')
  await waitFor(() => expect(document.activeElement).toBe(input))

  return input
}

describe('File', () => {
  it('keeps the editor open when canceling during the reference check', async () => {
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
    const input = await openInlineEditor()
    await userEvent.clear(input)
    await userEvent.type(input, 'renamed{Enter}{Escape}')

    expect(screen.getByRole('textbox')).toHaveProperty('value', 'renamed')
    check.resolve({ references: [], referencedBy: ['/generators/test.k6g'] })
    expect(await screen.findByText('Update references')).toBeDefined()
  })
})
