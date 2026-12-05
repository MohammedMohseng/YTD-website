export interface ParsedDownloadProgress {
  progressPercent: number | null
  totalBytes: number | null
  speedBytesPerSecond: number | null
  etaSeconds: number | null
}

export class DownloadProgressTracker {
  private readonly stageCount: number
  private readonly stageWeights: number[]
  private stage = 0
  private lastPercent: number | null = null
  private highestPercent = 0

  constructor(stageCount: number, formatBytes?: Array<number | null>) {
    this.stageCount = Number.isSafeInteger(stageCount) && stageCount > 0 ? stageCount : 1
    const knownFormatBytes = (formatBytes ?? []).filter(
      (bytes): bytes is number => bytes !== null && Number.isSafeInteger(bytes) && bytes > 0
    )

    if (formatBytes?.length === this.stageCount && knownFormatBytes.length === this.stageCount) {
      const totalBytes = knownFormatBytes.reduce((total, bytes) => total + bytes, 0)
      this.stageWeights = knownFormatBytes.map((bytes) => bytes / totalBytes)
    } else {
      this.stageWeights = Array.from({ length: this.stageCount }, () => 1 / this.stageCount)
    }
  }

  update(progress: ParsedDownloadProgress): number | null {
    const percent = progress.progressPercent
    if (percent === null) return null

    if (
      this.stage < this.stageCount - 1 &&
      this.lastPercent !== null &&
      this.lastPercent >= 90 &&
      percent <= 10
    ) {
      this.stage += 1
    }

    this.lastPercent = percent

    const completedWeight = this.stageWeights
      .slice(0, this.stage)
      .reduce((total, weight) => total + weight, 0)
    const overallPercent =
      (completedWeight + (this.stageWeights[this.stage] ?? 0) * (percent / 100)) * 100
    this.highestPercent = Math.max(this.highestPercent, overallPercent)
    return Math.min(Math.round(this.highestPercent * 10) / 10, 99)
  }
}

function parseBytes(value: string | undefined): number | null {
  if (!value) return null

  const match = value.match(/([\d.]+)\s*(B|KiB|MiB|GiB|TiB|kB|MB|GB|TB)/i)
  if (!match) return null

  const amount = Number(match[1])
  if (!Number.isFinite(amount) || amount < 0) return null

  const unit = match[2].toLowerCase()
  const exponent = unit.endsWith('ib')
    ? ['b', 'kib', 'mib', 'gib', 'tib'].indexOf(unit)
    : ['b', 'kb', 'mb', 'gb', 'tb'].indexOf(unit)
  if (exponent < 0) return null

  return Math.round(amount * (unit.endsWith('ib') ? 1024 : 1000) ** exponent)
}

function parseEta(value: string | undefined): number | null {
  if (!value) return null
  const parts = value.split(':').map(Number)
  if (parts.some((part) => !Number.isInteger(part) || part < 0) || parts.length < 2) {
    return null
  }

  return parts.reduce((seconds, part) => seconds * 60 + part, 0)
}

export function parseYtDlpProgressLine(line: string): ParsedDownloadProgress | null {
  const progressMatch = line.match(/\[download\]\s+([\d.]+)%/)
  const sizeMatch = line.match(/\bof\s+~?([\d.]+\s*(?:B|KiB|MiB|GiB|TiB|kB|MB|GB|TB))/i)
  const speedMatch = line.match(/\bat\s+([\d.]+\s*(?:B|KiB|MiB|GiB|TiB|kB|MB|GB|TB))\/s/i)
  const etaMatch = line.match(/\bETA\s+(\d{1,2}(?::\d{2}){1,2})/i)
  const progressPercent = progressMatch ? Number(progressMatch[1]) : null
  const totalBytes = parseBytes(sizeMatch?.[1])
  const speedBytesPerSecond = parseBytes(speedMatch?.[1])
  const etaSeconds = parseEta(etaMatch?.[1])

  if (
    progressPercent === null &&
    totalBytes === null &&
    speedBytesPerSecond === null &&
    etaSeconds === null
  ) {
    return null
  }

  return {
    progressPercent:
      progressPercent === null || !Number.isFinite(progressPercent)
        ? null
        : Math.max(0, Math.min(100, progressPercent)),
    totalBytes,
    speedBytesPerSecond,
    etaSeconds
  }
}
