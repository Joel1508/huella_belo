import { NavLink, Outlet } from 'react-router-dom'
import { Home, Calculator, Fingerprint, FileBarChart, Info } from 'lucide-react'

const links = [
  { to: '/', label: 'Mi dinero', icon: Home },
  { to: '/simulador', label: 'Simulador', icon: Calculator },
  { to: '/huella', label: 'Huella', icon: Fingerprint },
  { to: '/reporte', label: 'Reporte', icon: FileBarChart },
]

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="sticky top-0 z-40 bg-amber-50/95 backdrop-blur border-b border-amber-200 text-amber-800 text-[11px] sm:text-xs px-4 py-1.5 sm:py-2 flex items-center gap-2 justify-center text-center">
        <Info size={14} className="shrink-0" />
        Prototipo con datos simulados. No constituye asesoría tributaria ni integración real con DIAN/bancos.
      </div>

      <header className="px-4 pt-4">
        <div className="max-w-6xl mx-auto h-14 px-4 sm:px-5 flex items-center justify-between rounded-full border border-slate-200 bg-surface/80 backdrop-blur">
          <div className="flex items-center gap-2 font-display font-bold text-lg tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand shadow-glow">
              <Fingerprint className="text-white" size={18} />
            </span>
            Huella <span className="hidden sm:inline text-slate-400 font-sans font-normal text-sm">· 30X × Belo</span>
          </div>
          <nav className="hidden md:flex gap-1">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-4 py-2 rounded-full text-sm transition-colors ${
                    isActive ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-500 hover:text-slate-900'
                  }`
                }
              >
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
          <span className="md:hidden rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-ink">
            Demo
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8 pb-28 md:pb-10">
        <Outlet />
      </main>

      {/* Menú inferior tipo app (móvil) */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        aria-label="Navegación principal"
      >
        <ul className="grid grid-cols-4">
          {links.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-slate-900' : 'text-slate-400'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                        isActive ? 'bg-brand text-white shadow-glow' : ''
                      }`}
                    >
                      <Icon size={18} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
