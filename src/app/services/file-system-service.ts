import { randomUUID } from 'node:crypto'
import { open, stat, unlink, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export class FileSystemService {
  async validateDirectoryWritable(directory: string): Promise<void> {
    let directoryStat
    try {
      directoryStat = await stat(directory)
    } catch (error) {
      throw new Error(`Download directory is unavailable: ${directory}. ${errorMessage(error)}`, {
        cause: error
      })
    }

    if (!directoryStat.isDirectory()) {
      throw new Error(`The selected download path is not a directory: ${directory}`)
    }

    const probePath = join(directory, `.yt-downloader-write-test-${randomUUID()}`)
    let probeCreated = false
    let handle: FileHandle | undefined
    try {
      handle = await open(probePath, 'wx', 0o600)
      probeCreated = true
      await handle.close()
      handle = undefined
      await unlink(probePath)
      probeCreated = false
    } catch (error) {
      if (handle) {
        try {
          await handle.close()
          handle = undefined
        } catch (closeError) {
          throw new Error(
            `Could not close the directory permission check in ${directory}: ${errorMessage(closeError)}`,
            { cause: closeError }
          )
        }
      }

      if (probeCreated) {
        try {
          await unlink(probePath)
        } catch (cleanupError) {
          throw new Error(
            `Could not clean up the directory permission check in ${directory}: ${errorMessage(cleanupError)}`,
            { cause: cleanupError }
          )
        }
      }

      throw new Error(
        `Cannot write to the selected download directory: ${directory}. ${errorMessage(error)}`,
        { cause: error }
      )
    }
  }
}
