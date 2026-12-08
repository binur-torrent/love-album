import React from 'react'
import ReactDOM from 'react-dom/client'
import { getDefaultStore } from 'jotai'
import App from './App'
import { albumAtom } from './state'
import { readAlbum, watchAlbum } from './storage'
import { loadFonts } from './fonts'
import './index.css'

async function start() {
  const fonts = loadFonts()
  try {
    getDefaultStore().set(albumAtom, await readAlbum())
  } catch (error) {
    console.warn("Local album unavailable", error)
  }
  watchAlbum(album => getDefaultStore().set(albumAtom, album))
  await fonts
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode><App /></React.StrictMode>,
  )
}
start()
