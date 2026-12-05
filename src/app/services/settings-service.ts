import { randomUUID } from 'node:crypto'
import { readFile, mkdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface ApplicationSettings {
  downloadDirectory?: string
  [key: string]: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isApplicationSettings(value: unknown): value is ApplicationSettings {
  return (
    isRecord(value) &&
    (value.downloadDirectory === undefined || typeof value.downloadDirectory === 'string')
  )
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isMissingFile(error: unknown): boolean {
  return isRecord(error) && error.code === 'ENOENT'
}

export class SettingsService {
  private readonly getUserDataPath: () => string

  constructor(getUserDataPath: () => string) {
    this.getUserDataPath = getUserDataPath
  }

  async getSettings(): Promise<ApplicationSettings> {
    const settingsPath = join(this.getUserDataPath(), 'settings.json')
    let serialized: string
    try {
      serialized = await readFile(settingsPath, 'utf8')
    } catch (error) {
      if (isMissingFile(error)) return {}
      throw new Error(`Could not read application settings: ${errorMessage(error)}`, {
        cause: error
      })
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(serialized)
    } catch (error) {
      throw new Error(`Application settings contain invalid JSON: ${errorMessage(error)}`, {
        cause: error
      })
    }

    if (!isApplicationSettings(parsed)) {
      throw new Error('Application settings have an unsupported format.')
    }
    return parsed
  }

  async saveSettings(settings: ApplicationSettings): Promise<void> {
    if (!isApplicationSettings(settings)) {
      throw new TypeError('Application settings have an unsupported format.')
    }

    const userDataPath = this.getUserDataPath()
    const settingsPath = join(userDataPath, 'settings.json')
    const temporaryPath = join(userDataPath, `.settings-${randomUUID()}.tmp`)

    try {
      await mkdir(userDataPath, { recursive: true })
      await writeFile(temporaryPath, JSON.stringify(settings, null, 2), {
        encoding: 'utf8',
        flag: 'wx'
      })
      await rename(temporaryPath, settingsPath)
    } catch (error) {
      try {
        await unlink(temporaryPath)
      } catch (cleanupError) {
        if (!isMissingFile(cleanupError)) {
          throw new Error(
            `Could not clean up temporary application settings: ${errorMessage(cleanupError)}`,
            { cause: cleanupError }
          )
        }
      }
      throw new Error(`Could not save application settings: ${errorMessage(error)}`, {
        cause: error
      })
    }
  }
}
