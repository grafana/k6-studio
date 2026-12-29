import { beforeEach, describe, expect, it } from 'vitest'

import { GeneratorFileDataSchema } from '@/schemas/generator'
import { createGeneratorData } from '@/test/factories/generator'

import { selectGeneratorData, selectIsGeneratorDirty } from './selectors'
import { useGeneratorStore } from './useGeneratorStore'

const oldPath = '/data/old.csv'
const newPath = '/data/new.csv'

// Files are parsed on load, which fixes the key order the dirty check relies on.
const generator = GeneratorFileDataSchema.parse(
  createGeneratorData({
    recordingPath: '/recordings/recording.har',
    testData: {
      variables: [],
      files: [{ name: oldPath }, { name: '/data/other.csv' }],
    },
    rules: [
      {
        id: 'rule',
        type: 'parameterization',
        enabled: true,
        filter: { path: '' },
        selector: { type: 'text', from: 'body', value: 'user' },
        value: {
          type: 'dataFileValue',
          fileName: oldPath,
          propertyName: 'user',
        },
      },
    ],
  })
)

function isDirty() {
  return selectIsGeneratorDirty(useGeneratorStore.getState())
}

beforeEach(() => {
  useGeneratorStore.getState().resetGeneratorFile()
})

describe('unsaved changes', () => {
  it('is not dirty before a generator is loaded', () => {
    expect(isDirty()).toBe(false)
  })

  it('is dirty after an edit until the edit is saved', () => {
    const store = useGeneratorStore.getState()
    store.setGeneratorFile(generator)
    expect(isDirty()).toBe(false)

    store.setAllowlist(['example.com'])
    expect(isDirty()).toBe(true)

    store.setSavedData(selectGeneratorData(useGeneratorStore.getState()))
    expect(isDirty()).toBe(false)
  })
})

describe('renameFileReferences', () => {
  it('points data files and rules at the new path', () => {
    const store = useGeneratorStore.getState()
    store.setGeneratorFile(generator)

    store.renameFileReferences({ oldPath, newPath, isSaved: true })

    const { files, rules, recordingPath } = useGeneratorStore.getState()
    expect(files).toEqual([{ name: newPath }, { name: '/data/other.csv' }])
    expect(rules[0]).toMatchObject({ value: { fileName: newPath } })
    expect(recordingPath).toBe('/recordings/recording.har')
  })

  it('keeps an unedited generator clean when the file on disk was updated too', () => {
    const store = useGeneratorStore.getState()
    store.setGeneratorFile(generator)

    store.renameFileReferences({ oldPath, newPath, isSaved: true })

    expect(isDirty()).toBe(false)
  })

  it('keeps unsaved edits', () => {
    const store = useGeneratorStore.getState()
    store.setGeneratorFile(generator)
    store.setAllowlist(['example.com'])

    store.renameFileReferences({ oldPath, newPath, isSaved: true })

    expect(useGeneratorStore.getState().allowlist).toEqual(['example.com'])
    expect(isDirty()).toBe(true)
  })

  it('leaves the generator dirty when the file on disk was not updated', () => {
    // Saving is what repairs the file, so the user has to see it is needed.
    const store = useGeneratorStore.getState()
    store.setGeneratorFile(generator)

    store.renameFileReferences({ oldPath, newPath, isSaved: false })

    expect(isDirty()).toBe(true)
  })
})
