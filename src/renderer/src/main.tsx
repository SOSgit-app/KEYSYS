import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installBrowserKeysys } from './web/install'
import './styles/global.css'

async function boot(): Promise<void> {
  await installBrowserKeysys()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

void boot()
