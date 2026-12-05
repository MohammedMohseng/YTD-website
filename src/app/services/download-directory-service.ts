import { resolve } from "node:path";
import type { DownloadDirectoryState } from "../../shared/types";
import { FileSystemService } from "./file-system-service";
import { SettingsService } from "./settings-service";

export class DownloadDirectoryService {
  private readonly getDefaultPath: () => string;
  private readonly fileSystemService: FileSystemService;
  private readonly settingsService: SettingsService;

  constructor(
    getUserDataPath: () => string,
    getDefaultPath: () => string,
    fileSystemService = new FileSystemService(),
    settingsService = new SettingsService(getUserDataPath),
  ) {
    this.getDefaultPath = getDefaultPath;
    this.fileSystemService = fileSystemService;
    this.settingsService = settingsService;
  }

  async getCurrent(): Promise<DownloadDirectoryState> {
    const settings = await this.settingsService.getSettings();
    const savedDirectory = settings.downloadDirectory;
    if (savedDirectory !== undefined && savedDirectory.trim().length === 0) {
      throw new Error(
        "The saved download directory is empty. Choose a new directory.",
      );
    }

    return savedDirectory === undefined
      ? { path: this.getDefaultPath(), isDefault: true }
      : { path: resolve(savedDirectory), isDefault: false };
  }

  async setDirectory(directory: string): Promise<DownloadDirectoryState> {
    const resolvedDirectory = resolve(directory);
    await this.fileSystemService.validateDirectoryWritable(resolvedDirectory);

    const settings = await this.settingsService.getSettings();
    await this.settingsService.saveSettings({
      ...settings,
      downloadDirectory: resolvedDirectory,
    });
    return { path: resolvedDirectory, isDefault: false };
  }

  async restoreDefault(): Promise<DownloadDirectoryState> {
    const settings = await this.settingsService.getSettings();
    const otherSettings = { ...settings };
    delete otherSettings.downloadDirectory;
    await this.settingsService.saveSettings(otherSettings);
    return { path: this.getDefaultPath(), isDefault: true };
  }

  async validateCurrent(): Promise<void> {
    const directory = await this.getCurrent();
    await this.fileSystemService.validateDirectoryWritable(directory.path);
  }
}
