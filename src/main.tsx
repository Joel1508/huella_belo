import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { OperationsProvider } from './store/OperationsContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <OperationsProvider>
        <App />
      </OperationsProvider>
    </BrowserRouter>
  </StrictMode>,
)
