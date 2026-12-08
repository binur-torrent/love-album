import React from 'react'
import ReactDOM from 'react-dom/client'
import { getDefaultStore } from 'jotai'
import App from './App'
import { albumAtom } from './state'
import { readAlbum } from './storage'
import { loadFonts } from './fonts'
import './index.css'

async function start() {
  const fonts = loadFonts()
  try {
    const store = getDefaultStore()
    store.set(albumAtom, await readAlbum(album => store.set(albumAtom, album)))
  } catch (error) {
    console.warn("Local album unavailable", error)
  }
  await fonts
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode><App /></React.StrictMode>,
  )
}
start()
