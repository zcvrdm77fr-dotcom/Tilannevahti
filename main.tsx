import {createRoot} from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import 'leaflet/dist/leaflet.css'
import './globals.css'
import Main from './components/Main'

createRoot(document.getElementById('root')!).render(<Main start={Date.now()}/>)
