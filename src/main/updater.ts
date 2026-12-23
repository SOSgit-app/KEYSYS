import { app, BrowserWindow, dialog } from 'electron'
import electronUpdater from 'electron-updater'
import { normalizeReleaseNotes } from '../shared/updateUtils'
import type { UpdateStatus } from '../shared/types'

const { autoUpdater } = electronUpdater

let currentStatus: UpdateStatus = { state: 'idle' }
let listenersAttached = false
let installInProgress = false
let suppressErrors = false

function emitStatus(status: UpdateStatus): void {
  currentStatus = status
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send('update:status', status)
  })
}

function getParentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

export function getUpdateStatus(): UpdateStatus {
  return currentStatus
}

export function setupAutoUpdater(): void {
  if (listenersAttached) return
  listenersAttached = true

  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowDowngrade = false

  autoUpdater.on('checking-for-update', () => {
    emitStatus({ state: 'checking' })
  })

  autoUpdater.on('update-available', (info) => {
    emitStatus({
      state: 'available',
      version: info.version,
      releaseNotes: normalizeReleaseNotes(info.releaseNotes)
    })
  })

  autoUpdater.on('update-not-available', (info) => {
    emitStatus({
      state: 'not-available',
      version: info.version
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    emitStatus({
      state: 'downloading',
      version: currentStatus.version,
      percent: progress.percent
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    emitStatus({
      state: 'downloaded',
      version: info.version,
      releaseNotes: normalizeReleaseNotes(info.releaseNotes)
    })
  })

  autoUpdater.on('error', (error) => {
    if (suppressErrors) return
    emitStatus({
      state: 'error',
      version: currentStatus.version,
      message: error instanceof Error ? error.message : 'Could not check for updates.'
    })
  })
}

export async function checkForUpdates(options: { silent: boolean }): Promise<UpdateStatus> {
  if (!app.isPackaged) {
    const status: UpdateStatus = {
      state: 'unavailable',
      version: app.getVersion(),
      message: 'Updates are available in the installed Windows app.'
    }
    if (!options.silent) {
      emitStatus(status)
      const parent = getParentWindow()
      if (parent) {
        await dialog.showMessageBox(parent, {
          type: 'info',
          title: 'KEYSYS Updates',
          message: 'Updates run in the installed Windows app.',
          detail: 'Package a GitHub Release build, install it, then check again from Help → Check for Updates.'
        })
      }
    }
    return status
  }

  suppressErrors = options.silent
  try {
    await autoUpdater.checkForUpdates()
  } catch (error) {
    if (!options.silent) {
      emitStatus({
        state: 'error',
        message: error instanceof Error ? error.message : 'Could not check for updates.'
      })
    }
  } finally {
    suppressErrors = false
  }

  if (!options.silent) {
    await presentManualCheckResult(currentStatus)
  }

  return currentStatus
}

async function presentManualCheckResult(status: UpdateStatus): Promise<void> {
  const parent = getParentWindow()
  if (!parent) return

  if (status.state === 'not-available') {
    await dialog.showMessageBox(parent, {
      type: 'info',
      title: 'KEYSYS Updates',
      message: `KEYSYS ${status.version ?? app.getVersion()} is up to date.`
    })
    return
  }

  if (status.state === 'available') {
    const { response } = await dialog.showMessageBox(parent, {
      type: 'info',
      title: 'KEYSYS Update Available',
      message: `KEYSYS ${status.version} is available.`,
      detail: 'Install the update now? KEYSYS will download it from GitHub Releases and restart.',
      buttons: ['Install Update', 'Later'],
      defaultId: 0,
      cancelId: 1
    })
    if (response === 0) {
      await installAvailableUpdate()
    }
    return
  }

  if (status.state === 'error' || status.state === 'unavailable') {
    await dialog.showMessageBox(parent, {
      type: 'warning',
      title: 'KEYSYS Updates',
      message: 'Could not check for updates.',
      detail: status.message
    })
  }
}

export async function installAvailableUpdate(): Promise<void> {
  if (!app.isPackaged) {
    throw new Error('Updates can only be installed from the packaged Windows app.')
  }

  if (installInProgress) return
  installInProgress = true

  try {
    if (currentStatus.state !== 'downloaded') {
      emitStatus({
        state: 'downloading',
        version: currentStatus.version,
        percent: currentStatus.percent ?? 0
      })
      await autoUpdater.downloadUpdate()
    }

    autoUpdater.quitAndInstall(false, true)
  } catch (error) {
    installInProgress = false
    const status: UpdateStatus = {
      state: 'error',
      version: currentStatus.version,
      message: error instanceof Error ? error.message : 'Failed to install the update.'
    }
    emitStatus(status)
    throw error
  }
}

export async function checkForUpdatesOnStartup(): Promise<void> {
  if (!app.isPackaged) return
  await checkForUpdates({ silent: true })
}
