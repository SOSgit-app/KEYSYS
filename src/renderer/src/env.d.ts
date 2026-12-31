/// <reference types="vite/client" />

import type { KeysysAPI } from '../../shared/types'

interface ImportMetaEnv {
  readonly VITE_APP_VERSION?: string
}

declare global {
  interface Window {
    keysys: KeysysAPI
  }
}

export {}
