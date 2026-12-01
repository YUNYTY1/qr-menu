import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { one } from '@/lib/status'
import type { Membership, Profile } from '@/types'

/**
 * Estado de la carga del perfil:
 *  - loading: todavía consultando
 *  - ready:   perfil cargado
 *  - missing: la consulta funcionó pero el usuario NO tiene perfil
 *  - error:   la consulta falló (red, permisos…); no significa que falte el perfil
 */
export type ProfileState = 'loading' | 'ready' | 'missing' | 'error'

interface AuthCtx {
  session: Session | null
  profile: Profile | null
  memberships: Membership[]
  loading: boolean
  recovery: boolean
  profileState: ProfileState
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthCtx>(null!)
export const useAuth = () => useContext(Ctx)

// Último inicio de sesión que ESTE navegador ya registró en el servidor.
const CLAIMED_KEY = 'underty-claimed-session'

// true = una sola sesión por cuenta; false = varios dispositivos a la vez
const SINGLE_SESSION: boolean = false

// Supabase incluye en el token un "session_id": es nuevo en cada inicio de sesión,
// se mantiene al renovar el token y es el mismo en todas las pestañas del navegador.
function getSessionId(session: Session | null): string | null {
  if (!session) return null
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return (JSON.parse(atob(payload)) as { session_id?: string }).session_id ?? null
  } catch {
    return null
  }
}

function getClaimedId() {
  try {
    return window.localStorage.getItem(CLAIMED_KEY)
  } catch {
    return null
  }
}

function setClaimedId(id: string) {
  try {
    window.localStorage.setItem(CLAIMED_KEY, id)
  } catch {
    // sin almacenamiento
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [loading, setLoading] = useState(true)
  const [recovery, setRecovery] = useState(false)
  const [profileState, setProfileState] = useState<ProfileState>('loading')
  const reqSeq = useRef(0)
  const latestLoad = useRef<Promise<void> | null>(null)
  // De qué usuario son los datos que están en pantalla
  const loadedUid = useRef<string | null>(null)
  const forcingLogout = useRef(false)
  const pendingClaim = useRef<{ id: string; promise: Promise<void> } | null>(null)

  const clearUser = useCallback(() => {
    reqSeq.current += 1
    latestLoad.current = null // las cargas en curso ya no tienen reemplazo que esperar
    loadedUid.current = null
    setProfile(null)
    setMemberships([])
    setProfileState('loading')
  }, [])

  const forceSignOutOtherDevice = useCallback(async () => {
    if (forcingLogout.current) return
    forcingLogout.current = true
    try {
      clearUser()
      setSession(null)
      await supabase.auth.signOut({ scope: 'local' })
    } finally {
      forcingLogout.current = false
    }
  }, [clearUser])

  // Si este inicio de sesión es nuevo, pasa a ser la sesión activa. Quien llama espera a que
  // termine, así nunca se compara contra un valor antiguo del servidor.
  const ensureClaimed = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    const id = getSessionId(data.session)
    if (!id || getClaimedId() === id) return

    let pending = pendingClaim.current
    if (!pending || pending.id !== id) {
      const promise = (async () => {
        const { error } = await supabase.rpc('claim_active_session', { p_session: id })
        if (error) console.error('No se pudo registrar la sesión activa:', error)
        else setClaimedId(id)
      })().finally(() => {
        pendingClaim.current = null
      })
      pending = { id, promise }
      pendingClaim.current = pending
    }
    await pending.promise
  }, [])

  const verifyActiveSession = useCallback(
    async (remoteSessionId?: string | null) => {
      if (forcingLogout.current || !remoteSessionId) return
      const { data } = await supabase.auth.getSession()
      const id = getSessionId(data.session)
      // Solo se compara si este inicio de sesión llegó a registrarse.
      if (!id || getClaimedId() !== id) return
      if (SINGLE_SESSION && remoteSessionId !== id) {
        await forceSignOutOtherDevice()
      }
    },
    [forceSignOutOtherDevice],
  )

  // Siempre carga la cuenta que está abierta AHORA. Otra pestaña puede haber cambiado de cuenta.
  const loadUser = useCallback(function start(): Promise<void> {
    const load = async (): Promise<void> => {
      const seq = ++reqSeq.current
      // Si otra carga más nueva reemplaza a esta, se espera a que la nueva termine:
      // así refresh() nunca vuelve antes de tener el perfil actualizado.
      const superseded = () => latestLoad.current ?? undefined
      try {
        await ensureClaimed()
        const before = (await supabase.auth.getSession()).data.session
        if (seq !== reqSeq.current) return superseded()
        setSession(before)
        if (!before) {
          clearUser()
          return
        }
        const uid = before.user.id
        if (loadedUid.current && loadedUid.current !== uid) {
          // Cambió la cuenta: no se muestran datos de la anterior
          loadedUid.current = null
          setProfile(null)
          setMemberships([])
          setProfileState('loading')
        }

        const [p, m] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
          supabase.from('restaurant_users').select('restaurant_id, role, restaurants(id,name,slug)').eq('user_id', uid),
        ])
        const after = (await supabase.auth.getSession()).data.session
        if (seq !== reqSeq.current) return superseded()
        // Si la cuenta cambió mientras se consultaba, la respuesta no sirve: se vuelve a cargar
        if (after?.user.id !== uid) return start()

        // Un error de consulta NO es lo mismo que "no hay perfil": no tocamos lo que ya había cargado.
        if (p.error || m.error) {
          console.error('No se pudo cargar la cuenta:', p.error ?? m.error)
          setProfileState('error')
          return
        }

        const prof = (p.data as (Profile & { active_session_id?: string | null }) | null) ?? null
        loadedUid.current = uid
        if (!prof) console.warn('Consulta sin perfil para el usuario', uid)
        setProfile(prof)
        setMemberships(
          ((m.data as any[]) ?? [])
            .map((x) => ({ restaurant_id: x.restaurant_id, role: x.role, restaurant: one<any>(x.restaurants) }))
            .filter((x) => x.restaurant),
        )
        setProfileState(prof ? 'ready' : 'missing')
        await verifyActiveSession(prof?.active_session_id)
      } catch (e) {
        if (seq !== reqSeq.current) return superseded()
        console.error('Error inesperado al cargar la cuenta:', e)
        setProfileState('error')
      }
    }
    const current = load()
    latestLoad.current = current
    return current
  }, [ensureClaimed, verifyActiveSession, clearUser])

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    setSession(data.session)
    if (data.session) {
      await loadUser()
    } else {
      clearUser()
    }
  }, [loadUser, clearUser])

  useEffect(() => {
    let alive = true
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!alive) return
        setSession(data.session)
        if (data.session) {
          await loadUser()
        }
        if (alive) setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') clearUser()
      if (s && (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION')) {
        // Fuera del callback para no bloquear a Supabase
        setTimeout(() => {
          void loadUser()
        }, 0)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [loadUser, clearUser])

  useEffect(() => {
    const uid = session?.user?.id
    if (!uid) return

    const channel = supabase
      .channel(`single-session-${uid}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        (payload) => {
          const nextSessionId = (payload.new as { active_session_id?: string | null } | null)?.active_session_id
          void verifyActiveSession(nextSessionId)
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [session?.user?.id, verifyActiveSession])

  const signOut = useCallback(async () => {
    // Se libera la sesión remota SOLO si sigue siendo la de este dispositivo (y antes de cerrar la sesión)
    const { data } = await supabase.auth.getSession()
    const id = getSessionId(data.session)
    if (id) {
      const { error } = await supabase.rpc('release_active_session', { p_session: id })
      if (error) console.error('No se pudo liberar la sesión activa:', error)
    }
    await supabase.auth.signOut({ scope: 'local' })
  }, [])

  return (
    <Ctx.Provider value={{ session, profile, memberships, loading, recovery, profileState, signOut, refresh }}>
      {children}
    </Ctx.Provider>
  )
}