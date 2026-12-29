import { GeneratorFileData } from '@/types/generator'
import { ImmerStateCreator } from '@/utils/typescript'

interface State {
  /** What the open generator looks like on disk, null when none is open. */
  savedData: GeneratorFileData | null
}

interface Actions {
  setSavedData: (savedData: GeneratorFileData) => void
}

export type SavedDataStore = State & Actions

export const createSavedDataSlice: ImmerStateCreator<SavedDataStore> = (
  set
) => ({
  savedData: null,
  setSavedData: (savedData) =>
    set((state) => {
      state.savedData = savedData
    }),
})
