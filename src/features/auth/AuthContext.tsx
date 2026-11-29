import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { one } from '@/lib/status'
import type { Membership, Profile } from '@/types'

interface AuthCtx {
  session: Session | null
  profile: Profile | null
  memberships: Membership[]
  loading: boolean
  recovery: boolean
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthCtx>(null!)
export const useAuth = () => useContext(Ctx)

const DEVICE_SESSION_KEY = 'underty-device-session'

function createSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function getLocalSessionId() {
  try {
    return window.sessionStorage.getItem(DEVICE_SESSION_KEY)
  } catch {
    return null
  }
}

function setLocalSessionId(id: string | null) {
  try {
    if (id) window.sessionStorage.setItem(DEVICE_SESSION_KEY, id)
    else window.sessionStorage.removeItem(DEVICE_SESSION_KEY)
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
  const reqSeq = useRef(0)
  const forcingLogout = useRef(false)
  const claimingSession = useRef(false)

  const forceSignOutOtherDevice = useCallback(async () => {
    if (forcingLogout.current) return
    forcingLogout.current = true
    try {
      setLocalSessionId(null)
      reqSeq.current += 1
      setProfile(null)
      setMemberships([])
      setSession(null)
      await supabase.auth.signOut({ scope: 'local' })
    } finally {
      forcingLogout.current = false
    }
  }, [])

  const claimActiveSession = useCallback(async (uid: string) => {
    if (claimingSession.current) return
    claimingSession.current = true
    try {
      const newId = createSessionId()
      setLocalSessionId(newId)
      await supabase.from('profiles').update({ active_session_id: newId }).eq('id', uid)
    } finally {
      claimingSession.current = false
    }
  }, [])

  const verifyActiveSession = useCallback(
    async (remoteSessionId?: string | null) => {
      if (claimingSession.current || forcingLogout.current) return
      const localId = getLocalSessionId()
      if (!localId || !remoteSessionId) return
      if (remoteSessionId !== localId) {
        await forceSignOutOtherDevice()
      }
    },
    [forceSignOutOtherDevice],
  )

  const loadUser = useCallback(async (uid: string) => {
    const seq = ++reqSeq.current
    const [p, m] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('restaurant_users').select('restaurant_id, role, restaurants(id,name,slug)').eq('user_id', uid),
    ])
    if (seq !== reqSeq.current) return
    const prof = (p.data as (Profile & { active_session_id?: string | null }) | null) ?? null
    setProfile(prof)
    setMemberships(
      ((m.data as any[]) ?? [])
        .map((x) => ({ restaurant_id: x.restaurant_id, role: x.role, restaurant: one<any>(x.restaurants) }))
        .filter((x) => x.restaurant),
    )
    await verifyActiveSession(prof?.active_session_id)
  }, [verifyActiveSession])

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    setSession(data.session)
    if (data.session) {
      await loadUser(data.session.user.id)
    } else {
      reqSeq.current += 1
      setProfile(null)
      setMemberships([])
    }
  }, [loadUser])

  useEffect(() => {
    let alive = true
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!alive) return
        setSession(data.session)
        if (data.session) {
          if (!getLocalSessionId()) {
            await claimActiveSession(data.session.user.id)
          }
          await loadUser(data.session.user.id)
        }
        if (alive) setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') {
        setLocalSessionId(null)
        reqSeq.current += 1
        setProfile(null)
        setMemberships([])
      }
      if (s && event === 'SIGNED_IN') {
        setTimeout(async () => {
          if (!getLocalSessionId()) {
            await claimActiveSession(s.user.id)
          }
          await loadUser(s.user.id)
        }, 0)
      } else if (s && (event === 'USER_UPDATED' || event === 'INITIAL_SESSION')) {
        setTimeout(() => {
          loadUser(s.user.id)
        }, 0)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [claimActiveSession, loadUser])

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
    const uid = session?.user?.id
    setLocalSessionId(null)
    if (uid) {
      await supabase.from('profiles').update({ active_session_id: null }).eq('id', uid)
    }
    await supabase.auth.signOut({ scope: 'local' })
  }, [session?.user?.id])

  return (
    <Ctx.Provider value={{ session, profile, memberships, loading, recovery, signOut, refresh }}>
      {children}
    </Ctx.Provider>
  )
}