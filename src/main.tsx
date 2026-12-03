import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
// Self-hosted variable Inter (one file per script subset; browsers fetch only the subsets in use)
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>
)
