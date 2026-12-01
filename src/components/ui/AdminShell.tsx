import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import Icon, { type IconName } from './Icon'

export interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
}

export type NavigationIntent = { type: 'route'; to: string } | { type: 'signOut' }

const MAX_TABS = 4

function SunIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  )
}

function MoonIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" />
    </svg>
  )
}

export default function AdminShell({
  title,
  nav,
  top,
  headerActions,
  darkMode = false,
  onToggleDarkMode,
  onInterceptNavigation,
  children,
}: {
  title: string
  nav: NavItem[]
  top?: ReactNode
  headerActions?: ReactNode
  darkMode?: boolean
  onToggleDarkMode?: () => void
  onInterceptNavigation?: (intent: NavigationIntent) => boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const { profile, session, signOut } = useAuth()
  const { pathname } = useLocation()

  const showMore = nav.length > MAX_TABS + 1
  const tabs = showMore ? nav.slice(0, MAX_TABS) : nav
  const extra = showMore ? nav.slice(MAX_TABS) : []
  const isOn = (n: NavItem) => (n.end ? pathname === n.to : pathname === n.to || pathname.startsWith(`${n.to}/`))
  const moreActive = extra.some(isOn)

  useEffect(() => {
    setOpen(false)
    setMoreOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!moreOpen) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false)
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [moreOpen])

  function handleNavClick(e: MouseEvent<HTMLAnchorElement>, to: string, closeDrawer = false) {
    if (to !== pathname && onInterceptNavigation) {
      const allowed = onInterceptNavigation({ type: 'route', to })
      if (!allowed) {
        e.preventDefault()
        return
      }
    }
    if (closeDrawer) setOpen(false)
  }

  function handleSignOut() {
    if (onInterceptNavigation) {
      const allowed = onInterceptNavigation({ type: 'signOut' })
      if (!allowed) return
    }
    setMoreOpen(false)
    signOut()
  }

  const account = profile?.full_name || session?.user.email

  return (
    <div
      className={`min-h-screen overflow-x-clip lg:flex ${
        darkMode ? 'panel-dark bg-[#090d16] text-slate-100' : 'bg-[#faf9f7] text-slate-900'
      }`}
    >
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Menú lateral: fijo en escritorio, cajón en celular */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-800/90 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-slate-300 shadow-2xl transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:max-w-none lg:translate-x-0 lg:shadow-none ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-center">
              <img
                src="/landing/logo-underty.png"
                alt="TuCartaPe By Underty"
                className="h-12 w-auto object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
              />
            </div>
            <p className="mt-1 truncate px-1 text-center text-[11px] font-semibold tracking-wide text-slate-400">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar menú"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {top && <div className="px-3 pb-1.5 pt-2.5">{top}</div>}

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-1.5">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              onClick={(e) => handleNavClick(e, n.to, true)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-md shadow-orange-600/25'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon name={n.icon} className="h-4 w-4 shrink-0" />
              <span className="truncate">{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 bg-slate-950/60 p-3">
          {onToggleDarkMode && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-orange-500/40 hover:bg-white/10"
            >
              <span className="flex items-center gap-2">
                {darkMode ? <SunIcon className="h-4 w-4 text-orange-400" /> : <MoonIcon className="h-4 w-4 text-orange-400" />}
                <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
              </span>
              <span
                className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                  darkMode ? 'bg-orange-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    darkMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          )}

          <div className="rounded-xl bg-white/5 px-3 py-2">
            <p className="truncate text-xs font-medium text-slate-300">{account}</p>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-1.5 flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-xs font-semibold text-slate-400 transition hover:bg-white/5 hover:text-rose-300"
            >
              <Icon name="logout" className="h-4 w-4" /> Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (solo celular y tableta) */}
        <header
          className={`sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b px-4 py-2 backdrop-blur-md lg:hidden ${
            darkMode
              ? 'border-slate-800/90 bg-[#0d1322]/90 text-slate-100'
              : 'border-slate-200/80 bg-white/90 text-slate-900'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <img
              src="/landing/logo-underty.png"
              alt="TuCartaPe By Underty"
              className="h-9 w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-2">
            {headerActions}
            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800/90 text-orange-400 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {darkMode ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
              </button>
            )}
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                darkMode ? 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30' : 'bg-orange-50 text-orange-700'
              }`}
            >
              {title}
            </span>
          </div>
        </header>

        {/* Barra superior en escritorio cuando haya acciones (ej. campanita) */}
        {headerActions && (
          <div
            className={`hidden items-center justify-end gap-2 border-b px-8 py-2.5 lg:flex ${
              darkMode
                ? 'border-slate-800/80 bg-[#0b101d]/80'
                : 'border-slate-200/70 bg-white/80'
            }`}
          >
            {headerActions}
          </div>
        )}

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 lg:pb-8">
          {children}
        </main>

        {/* Barra inferior estilo app */}
        {nav.length > 0 && (
          <nav
            aria-label="Secciones del panel"
            className={`fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden ${
              darkMode
                ? 'border-slate-800/90 bg-[#0d1322]/95 shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.65)]'
                : 'border-slate-200/90 bg-white/95 shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)]'
            }`}
          >
            <div
              className="mx-auto grid max-w-xl"
              style={{ gridTemplateColumns: `repeat(${tabs.length + (showMore ? 1 : 0)}, minmax(0, 1fr))` }}
            >
              {tabs.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={(e) => handleNavClick(e, n.to)}
                  className="flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 pt-1 text-[10px] font-semibold leading-tight active:scale-95"
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                          isActive
                            ? darkMode
                              ? 'bg-orange-500/20 text-orange-400'
                              : 'bg-orange-100 text-orange-600'
                            : darkMode
                              ? 'text-slate-400'
                              : 'text-slate-500'
                        }`}
                      >
                        <Icon name={n.icon} className="h-5 w-5" />
                      </span>
                      <span
                        className={`max-w-full truncate ${
                          isActive
                            ? darkMode
                              ? 'text-orange-400'
                              : 'text-orange-700'
                            : darkMode
                              ? 'text-slate-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {n.label}
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
              {showMore && (
                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  aria-haspopup="dialog"
                  className="flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 pt-1 text-[10px] font-semibold leading-tight active:scale-95"
                >
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      moreActive
                        ? darkMode
                          ? 'bg-orange-500/20 text-orange-400'
                          : 'bg-orange-100 text-orange-600'
                        : darkMode
                          ? 'text-slate-400'
                          : 'text-slate-500'
                    }`}
                  >
                    <Icon name="menu" className="h-5 w-5" />
                  </span>
                  <span
                    className={`max-w-full truncate ${
                      moreActive
                        ? darkMode
                          ? 'text-orange-400'
                          : 'text-orange-700'
                        : darkMode
                          ? 'text-slate-400'
                          : 'text-slate-500'
                    }`}
                  >
                    Más
                  </span>
                </button>
              )}
            </div>
          </nav>
        )}
      </div>

      {/* Hoja "Más" */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Más opciones">
          <div className="anim-fade-in absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" onClick={() => setMoreOpen(false)} />
          <div
            className={`anim-sheet-in absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl ${
              darkMode ? 'border-t border-slate-800 bg-[#0f172a] text-slate-100' : 'bg-white text-slate-900'
            }`}
          >
            <div className={`mx-auto mb-3 h-1.5 w-11 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`} aria-hidden="true" />
            <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Más opciones</p>
            <div className="grid gap-1">
              {extra.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={(e) => handleNavClick(e, n.to)}
                  className={({ isActive }) =>
                    `flex min-h-[52px] items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition active:scale-[0.99] ${
                      isActive
                        ? darkMode
                          ? 'bg-orange-500/15 text-orange-300'
                          : 'bg-orange-50 text-orange-700'
                        : darkMode
                          ? 'text-slate-200 active:bg-slate-800'
                          : 'text-slate-700 active:bg-slate-100'
                    }`
                  }
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon name={n.icon} className="h-5 w-5" />
                  </span>
                  <span className="truncate">{n.label}</span>
                </NavLink>
              ))}
            </div>
            <div className={`mt-3 border-t pt-3 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
              {account && <p className="truncate px-1 pb-1 text-xs font-medium text-slate-400">{account}</p>}
              <button
                type="button"
                onClick={handleSignOut}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition ${
                  darkMode ? 'text-rose-400 active:bg-rose-950/50' : 'text-rose-600 active:bg-rose-50'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    darkMode ? 'bg-rose-950/60 text-rose-400' : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  <Icon name="logout" className="h-5 w-5" />
                </span>
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}