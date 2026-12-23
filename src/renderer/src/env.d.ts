/// <reference types="vite/client" />

import type { KeysysAPI } from '../../shared/types'

declare global {
  interface Window {
    keysys: KeysysAPI
  }
}

export {}
