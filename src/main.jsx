import React from 'react'
import ReactDOM from 'react-dom/client'
import { getDefaultStore } from 'jotai'
import App from './App'
import { albumAtom, backgroundAtom, DEFAULT_BACKGROUND } from './state'
import { readAlbum, readBackground } from './storage'
import { loadFonts } from './fonts'
import './index.css'

async function start() {
  const fonts = loadFonts()
  try {
    const store = getDefaultStore()
    store.set(albumAtom, await readAlbum({
      onAlbum: album => store.set(albumAtom, album),
      onBackground: src => store.set(backgroundAtom, src || DEFAULT_BACKGROUND),
    }))
    store.set(backgroundAtom, (await readBackground()) || DEFAULT_BACKGROUND)
  } catch (error) {
    console.warn("Local album unavailable", error)
  }
  await fonts
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode><App /></React.StrictMode>,
  )
}
start()
