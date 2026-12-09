import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/roboto'
import './styles.css'
import './config.css'
import { unlockAudioOnFirstGesture } from './sounds'

unlockAudioOnFirstGesture()
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
