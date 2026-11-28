import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Simulator from './pages/Simulator'
import Confirm from './pages/Confirm'
import Trace from './pages/Trace'
import Report from './pages/Report'
import Verify from './pages/Verify'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/simulador" element={<Simulator />} />
        <Route path="/confirmar" element={<Confirm />} />
        <Route path="/huella" element={<Trace />} />
        <Route path="/huella/:rootTraceId" element={<Trace />} />
        <Route path="/reporte" element={<Report />} />
      </Route>
      <Route path="/verificar/:code" element={<Verify />} />
    </Routes>
  )
}
