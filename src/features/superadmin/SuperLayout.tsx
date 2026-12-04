import { useCallback, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import AdminShell, { type NavItem } from '@/components/ui/AdminShell'

const SUPER_THEME_KEY = 'tucartape-panel-theme'

const nav: NavItem[] = [
  { to: '/superadmin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/superadmin/restaurants', label: 'Restaurantes', icon: 'store' },
  { to: '/superadmin/plans', label: 'Planes', icon: 'plans' },
  { to: '/superadmin/payments', label: 'Pagos', icon: 'check' },
  { to: '/superadmin/suggestions', label: 'Sugerencias', icon: 'check' },
]

export default function SuperLayout() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SUPER_THEME_KEY) === 'dark'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(SUPER_THEME_KEY, darkMode ? 'dark' : 'light')
    } catch {
      // ignorar errores de storage
    }
    document.documentElement.classList.toggle('panel-dark', darkMode)
    return () => {
      document.documentElement.classList.remove('panel-dark')
    }
  }, [darkMode])

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev)
  }, [])

  return (
    <AdminShell title="Grupo Underty" nav={nav} darkMode={darkMode} onToggleDarkMode={toggleDarkMode}>
      <Outlet />
    </AdminShell>
  )
}