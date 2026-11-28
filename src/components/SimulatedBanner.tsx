import { Info } from 'lucide-react'

export default function SimulatedBanner() {
  return (
    <div className="sticky top-0 z-40 bg-amber-50/95 backdrop-blur border-b border-amber-200 text-amber-800 text-[11px] sm:text-xs px-4 py-1.5 sm:py-2 flex items-center gap-2 justify-center text-center">
      <Info size={14} className="shrink-0" />
      Prototipo con datos simulados. No constituye asesoría tributaria ni integración real con DIAN/bancos.
    </div>
  )
}
