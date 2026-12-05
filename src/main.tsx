import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { db } from './db'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// Offline support (production build only, so dev reloads stay fresh).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js')
}

// Ask the browser not to evict our data under storage pressure.
navigator.storage?.persist?.()

// Handy for debugging in the browser console during development only.
if (import.meta.env.DEV) Object.defineProperty(window, 'db', { get: () => db })
