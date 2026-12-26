import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startGraphPersistence } from './ui/startupGraph'

/** localStorage, or null where the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Restore the saved graph, or open a share link, before the first draw.
startGraphPersistence(window.location.href, browserStorage(), () =>
  window.history.replaceState(null, '', window.location.pathname),
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
