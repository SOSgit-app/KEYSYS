import { BrowserWindow, Menu, app, dialog, shell } from 'electron'
import {
  getBackupsDir,
  getProfileDir,
  restoreBackupFromFile,
  saveBackup
} from './profile'
import { checkForUpdates } from './updater'

function getParentWindow(): BrowserWindow {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  if (!window) throw new Error('No active window available.')
  return window
}

function notifyRenderer(channel: string, payload: unknown): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send(channel, payload)
  })
}

async function handleSaveBackup(): Promise<void> {
  try {
    const result = saveBackup()
    notifyRenderer('backup:saved', result)
  } catch (error) {
    notifyRenderer('backup:error', {
      message: error instanceof Error ? error.message : 'Failed to save backup.'
    })
  }
}

async function handleRestoreBackup(): Promise<void> {
  try {
    const parentWindow = getParentWindow()
    const { canceled, filePaths } = await dialog.showOpenDialog(parentWindow, {
      title: 'Restore Backup',
      defaultPath: getBackupsDir(),
      filters: [{ name: 'KEYSYS Backup', extensions: ['json'] }],
      properties: ['openFile']
    })

    if (canceled || filePaths.length === 0) return

    const result = restoreBackupFromFile(filePaths[0])
    notifyRenderer('backup:restored', result)
  } catch (error) {
    notifyRenderer('backup:error', {
      message: error instanceof Error ? error.message : 'Failed to restore backup.'
    })
  }
}

async function handleOpenProfileFolder(): Promise<void> {
  await shell.openPath(getProfileDir())
}

export function createApplicationMenu(): void {
  const isMac = process.platform === 'darwin'

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Save Backup',
          accelerator: 'CmdOrCtrl+S',
          click: () => void handleSaveBackup()
        },
        {
          label: 'Restore Backup…',
          accelerator: 'CmdOrCtrl+O',
          click: () => void handleRestoreBackup()
        },
        { type: 'separator' },
        {
          label: 'Open Profile Folder',
          click: () => void handleOpenProfileFolder()
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates…',
          click: () => void checkForUpdates({ silent: false })
        },
        { type: 'separator' },
        {
          label: 'About KEYSYS',
          click: () => {
            const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
            const options = {
              type: 'info' as const,
              title: 'About KEYSYS',
              message: `KEYSYS ${app.getVersion()}`,
              detail: 'Air Force Key Checkout and Tracking System'
            }
            if (parent) {
              void dialog.showMessageBox(parent, options)
            } else {
              void dialog.showMessageBox(options)
            }
          }
        }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
