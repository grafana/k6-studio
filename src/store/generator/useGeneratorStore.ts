import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'

import { ProxyData } from '@/types'
import { GeneratorFileData } from '@/types/generator'
import { renameGeneratorReferences } from '@/utils/generatorReferences'
import { exhaustive } from '@/utils/typescript'

import { selectGeneratorData } from './selectors'
import {
  createRecordingSlice,
  createRulesSlice,
  createTestDataSlice,
  createTestOptionsSlice,
  RecordingSliceStore,
  RulesSliceStore,
  TestDataStore,
  TestOptionsStore,
} from './slices'
import { createSavedDataSlice, SavedDataStore } from './slices/savedData'
import { createScriptDataSlice, ScriptDataStore } from './slices/script'

interface RenamedReference {
  oldPath: string
  newPath: string
  /** Whether the generator file on disk already points at the new path. */
  isSaved: boolean
}

export interface GeneratorStore
  extends
    RecordingSliceStore,
    RulesSliceStore,
    TestDataStore,
    TestOptionsStore,
    ScriptDataStore,
    SavedDataStore {
  /** Keeps the open generator pointing at a renamed file, unsaved edits included. */
  renameFileReferences: (reference: RenamedReference) => void
  setGeneratorFile: (
    generatorFile: GeneratorFileData,
    recording?: ProxyData[]
  ) => void
  resetGeneratorFile: () => void
}

export const useGeneratorStore = create<GeneratorStore>()(
  immer((set, ...rest) => ({
    ...createRecordingSlice(set, ...rest),
    ...createRulesSlice(set, ...rest),
    ...createTestDataSlice(set, ...rest),
    ...createTestOptionsSlice(set, ...rest),
    ...createScriptDataSlice(set, ...rest),
    ...createSavedDataSlice(set, ...rest),
    renameFileReferences: ({ oldPath, newPath, isSaved }) =>
      set((state) => {
        const { recordingPath, testData, rules } = renameGeneratorReferences(
          selectGeneratorData(state),
          oldPath,
          newPath
        )

        state.recordingPath = recordingPath
        state.files = testData.files
        state.rules = rules

        if (isSaved && state.savedData !== null) {
          state.savedData = renameGeneratorReferences(
            state.savedData,
            oldPath,
            newPath
          )
        }
      }),
    setGeneratorFile: (generatorFile) =>
      set((state) => {
        const {
          options: { thinkTime, loadProfile, thresholds, cloud },
          testData: { variables, files },
          recordingPath,
          rules,
          allowlist,
          includeStaticAssets,
          scriptName,
          wizardUsed,
        } = generatorFile

        state.savedData = generatorFile
        state.selectedRuleId = null
        // options
        state.sleepType = thinkTime.sleepType
        state.timing = thinkTime.timing
        state.loadZones = cloud.loadZones
        state.thresholds = thresholds
        state.executor = loadProfile.executor
        switch (loadProfile.executor) {
          case 'ramping-vus':
            state.stages = loadProfile.stages
            break
          case 'shared-iterations':
            state.iterations = loadProfile.iterations
            state.vus = loadProfile.vus
            break
          default:
            exhaustive(loadProfile)
        }
        // data
        state.variables = variables
        state.files = files
        // recording
        state.recordingPath = recordingPath
        state.allowlist = allowlist

        state.includeStaticAssets = includeStaticAssets
        state.scriptName = scriptName
        state.wizardUsed = wizardUsed
        // rules
        state.rules = rules
        state.previewOriginalRequests = false
      }),
    resetGeneratorFile: () =>
      set(() => {
        return useGeneratorStore.getInitialState()
      }),
  }))
)
