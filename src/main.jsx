import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { captureRedirect } from './viessmann'

// Rückkehr von der Viessmann-Anmeldung vor dem ersten Rendern abfangen
captureRedirect()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
