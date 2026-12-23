import { app } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'

export function getAppIconPath(): string | undefined {
  const candidates = [
    join(app.getAppPath(), 'resources', 'icon.ico'),
    join(app.getAppPath(), 'resources', 'icon.png'),
    join(__dirname, '../../resources/icon.ico'),
    join(__dirname, '../../resources/icon.png')
  ]

  return candidates.find((candidate) => existsSync(candidate))
}
