import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from './AuthContext'
import { PageLoader } from '@/components/ui/Feedback'
import LandingPage from '@/features/public/LandingPage'

// Usuarios (por id) de los que ya sabemos que tienen contraseña.
// Evita repetir la consulta en cada cambio de ruta.
const passwordOk = new Set<string>()

/**
 * Devuelve:
 *  - true  -> tiene contraseña (o no aplica la comprobación)
 *  - false -> NO tiene contraseña: hay que mandarlo a crearla
 *  - null  -> todavía comprobando
 */
function usePasswordCheck(userId: string | undefined, skip: boolean): boolean | null {
  const cached = !!userId && passwordOk.has(userId)
  const [result, setResult] = useState<{ uid: string; ok: boolean } | null>(null)

  useEffect(() => {
    if (!userId || skip || cached) return
    let cancelled = false

    supabase.rpc('has_password').then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        // Si la función aún no existe o falla, no bloqueamos a nadie.
        console.error('has_password', error)
      }
      const ok = error ? true : Boolean(data)
      if (ok) passwordOk.add(userId)
      setResult({ uid: userId, ok })
    })

    return () => {
      cancelled = true
    }
  }, [userId, skip, cached])

  if (skip || !userId || cached) return true
  if (!result || result.uid !== userId) return null
  return result.ok
}

/**
 * "Cargando tu cuenta…" con salida de emergencia.
 *  - Si la consulta del perfil falló (error) o el perfil no existe (missing), se avisa enseguida
 *    con el mensaje que corresponde, sin dejar la pantalla cargando para siempre.
 *  - Si solo está tardando, tras unos segundos se ofrece reintentar o cerrar sesión.
 */
function AccountLoader() {
  const { refresh, signOut, profileState } = useAuth()
  const [slow, setSlow] = useState(false)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [])

  const failed = profileState === 'error' || profileState === 'missing'

  async function retry() {
    setRetrying(true)
    setSlow(false)
    try {
      await refresh()
    } finally {
      setRetrying(false)
      setTimeout(() => setSlow(true), 6000)
    }
  }

  const title =
    profileState === 'missing'
      ? 'No encontramos tu perfil'
      : profileState === 'error'
        ? 'No pudimos cargar tu cuenta'
        : 'Está tardando más de lo normal'
  const text =
    profileState === 'missing'
      ? 'Tu cuenta existe, pero no tiene perfil. Cierra sesión y vuelve a entrar. Si sigue igual, escríbenos.'
      : profileState === 'error'
        ? 'Hubo un problema al consultar tus datos. Revisa tu conexión e inténtalo de nuevo.'
        : 'Puede que tu sesión esté desactualizada. Prueba de nuevo o cierra sesión para volver a entrar.'

  const card = (
    <div
      role="alert"
      className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xl"
    >
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-600">{text}</p>
      <div className="mt-3 flex justify-center gap-2">
        <button
          type="button"
          disabled={retrying}
          onClick={retry}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {retrying ? 'Reintentando…' : 'Reintentar'}
        </button>
        <button
          type="button"
          onClick={() => signOut()}
          className="rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-700"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  )

  if (failed) {
    return <div className="flex min-h-screen items-center justify-center p-6">{card}</div>
  }

  return (
    <>
      <PageLoader label="Cargando tu cuenta…" />
      {slow && <div className="fixed inset-x-0 bottom-10 z-50 mx-auto flex w-[calc(100%-2rem)] justify-center">{card}</div>}
    </>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  const loc = useLocation()

  const skipPasswordCheck = !profile || profile.is_superadmin || !profile.otp_verified
  const hasPassword = usePasswordCheck(session?.user?.id, skipPasswordCheck)

  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (!profile) return <AccountLoader />
  if (!profile.is_superadmin && !profile.otp_verified) {
    return <Navigate to="/registro?verify_google=1" replace />
  }
  // Cuenta creada con clave temporal: no entra hasta cambiarla
  if ((profile as { must_change_password?: boolean }).must_change_password) {
    return <Navigate to="/registro?set_password=1" replace />
  }
  if (hasPassword === null) return <AccountLoader />
  if (hasPassword === false) return <Navigate to="/registro?set_password=1" replace />
  return <>{children}</>
}

export function RequireSuperadmin({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/login" replace />
  // Esperar a que se resuelva el perfil antes de decidir (antes redirigía a "/" si aún era null)
  if (!profile) return <AccountLoader />
  if (!profile.is_superadmin) return <Navigate to="/" replace />
  return <>{children}</>
}

export function HomeRedirect() {
  const { session, profile, memberships, loading } = useAuth()

  const skipPasswordCheck = !profile || profile.is_superadmin || !profile.otp_verified
  const hasPassword = usePasswordCheck(session?.user?.id, skipPasswordCheck)

  if (loading) return <PageLoader />
  if (!session) return <LandingPage />
  if (!profile) return <AccountLoader />
  if (profile.is_superadmin) return <Navigate to="/superadmin" replace />
  if (!profile.otp_verified) return <Navigate to="/registro?verify_google=1" replace />
  if ((profile as { must_change_password?: boolean }).must_change_password) return <Navigate to="/registro?set_password=1" replace />
  if (hasPassword === null) return <AccountLoader />
  if (hasPassword === false) return <Navigate to="/registro?set_password=1" replace />
  if (memberships.length > 0) return <Navigate to={`/panel/${memberships[0].restaurant_id}`} replace />
  return <Navigate to="/empezar" replace />
}