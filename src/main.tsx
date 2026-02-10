import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import UploadPage from './pages/UploadPage'
import OverviewPage from './pages/OverviewPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <div className='w-screen h-screen'>
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/upload1" element={<UploadPage />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/overview/:id" element={<OverviewPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  </StrictMode>,
)
