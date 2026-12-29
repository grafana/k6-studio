import { GeneratorFileData } from '@/types/generator'
import * as path from '@/utils/path'

/**
 * Points every reference to `oldPath` at `newPath`. The main process uses this
 * for files on disk, the renderer for the generator that is currently open.
 */
export function renameGeneratorReferences(
  generator: GeneratorFileData,
  oldPath: string,
  newPath: string
): GeneratorFileData {
  return {
    ...generator,
    recordingPath: path.equal(generator.recordingPath, oldPath)
      ? newPath
      : generator.recordingPath,
    testData: {
      ...generator.testData,
      files: generator.testData.files.map((file) => ({
        ...file,
        name: path.equal(file.name, oldPath) ? newPath : file.name,
      })),
    },
    rules: generator.rules.map((rule) => {
      if (
        rule.type === 'parameterization' &&
        rule.value.type === 'dataFileValue' &&
        path.equal(rule.value.fileName, oldPath)
      ) {
        return { ...rule, value: { ...rule.value, fileName: newPath } }
      }
      return rule
    }),
  }
}
