import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { isOrderSoundEnabled, playNewOrderSound, setOrderSoundEnabled, unlockOrderAudio } from '@/lib/sound'
import Icon from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Feedback'

export type NotificationType = 'payment_approved' | 'payment_rejected' | 'new_order'

export interface AppNotification {
  id: string
  restaurant_id: string
  branch_id: string | null
  type: NotificationType
  title: string
  body: string
  link: string | null
  read_at: string | null
  created_at: string
}

type EventKind = 'order_new' | 'payment' | 'delivered' | 'cancelled' | 'reopened' | 'plan_ok' | 'plan_bad'

const SELECT_COLS = 'id, restaurant_id, branch_id, type, title, body, link, read_at, created_at'

function detectEventKind(n: AppNotification): EventKind {
  if (n.type === 'payment_approved') return 'plan_ok'
  if (n.type === 'payment_rejected') return 'plan_bad'

  const t = (n.title || '').toUpperCase()
  if (t.startsWith('CANCELADO')) return 'cancelled'
  if (t.startsWith('REABIERTO')) return 'reopened'
  if (t.startsWith('COBRO Y ENTREGA')) return 'delivered'
  if (t.startsWith('ENTREGA')) return 'delivered'
  if (t.startsWith('COBRO')) return 'payment'
  return 'order_new'
}

function timeAgo(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return 'Ahora'
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `Hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `Hace ${hrs} h`
  const days = Math.floor(hrs / 24)
  return `Hace ${days} d`
}

/** Normaliza y restringe la navegación únicamente a rutas internas del restaurante actual */
function resolveSafeRoute(restaurantId: string, n: AppNotification): string {
  const base = `/panel/${restaurantId}`
  if (n.type === 'new_order') return `${base}/orders`
  if (n.type === 'payment_approved' || n.type === 'payment_rejected') return `${base}/plan`

  if (n.link) {
    if (n.link === '/panel/pedidos') return `${base}/orders`
    if (n.link === '/panel/plan') return `${base}/plan`
    if (n.link.startsWith(`${base}/`)) return n.link
  }
  return base
}

export default function NotificationsBell({
  restaurantId,
  onNavigateRequest,
}: {
  restaurantId: string
  onNavigateRequest?: (to: string) => boolean
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast

  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [soundOn, setSoundOn] = useState<boolean>(() => isOrderSoundEnabled())
  const containerRef = useRef<HTMLDivElement>(null)
  const seenIdsRef = useRef<Set<string>>(new Set())
  const channelRef = useRef<RealtimeChannel | null>(null)

  const unreadCount = useMemo(() => items.filter((n) => !n.read_at).length, [items])

  const loadNotifications = useCallback(async (isCancelled: () => boolean) => {
    if (!restaurantId) return
    const { data, error } = await supabase
      .from('notifications')
      .select(SELECT_COLS)
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(25)

    if (isCancelled()) return
    if (!error && data) {
      const list = data as AppNotification[]
      list.forEach((n) => seenIdsRef.current.add(n.id))
      setItems(list)
    }
    setLoading(false)
  }, [restaurantId])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    seenIdsRef.current.clear()
    void loadNotifications(() => cancelled)
    return () => {
      cancelled = true
    }
  }, [loadNotifications])

  useEffect(() => {
    const unlock = () => unlockOrderAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  useEffect(() => {
    if (!restaurantId) return

    let active = true
    const chKey = `notif_${restaurantId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const ch = supabase.channel(chKey)
    channelRef.current = ch

    ch.on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      (payload) => {
        if (!active) return
        const incoming = payload.new as AppNotification
        if (!incoming?.id || incoming.restaurant_id !== restaurantId) return
        if (seenIdsRef.current.has(incoming.id)) return
        seenIdsRef.current.add(incoming.id)

        setItems((prev) => [incoming, ...prev].slice(0, 30))

        const kind = detectEventKind(incoming)
        if (kind === 'cancelled' || kind === 'plan_bad') {
          toastRef.current(`${incoming.title}: ${incoming.body}`, 'error')
        } else if (kind === 'delivered' || kind === 'payment' || kind === 'plan_ok') {
          playNewOrderSound()
          toastRef.current(`${incoming.title}: ${incoming.body}`, 'success')
        } else {
          playNewOrderSound()
          toastRef.current(`${incoming.title}: ${incoming.body}`, 'info')
        }
      }
    )

    ch.subscribe()

    return () => {
      active = false
      channelRef.current = null
      void ch.unsubscribe()
      void supabase.removeChannel(ch)
    }
  }, [restaurantId])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function markOneRead(id: string) {
    const now = new Date().toISOString()
    setItems((prev) => prev.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)))
    await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('id', id)
      .eq('restaurant_id', restaurantId)
      .is('read_at', null)
  }

  async function markAllRead() {
    if (unreadCount === 0) return
    const now = new Date().toISOString()
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })))
    await supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('restaurant_id', restaurantId)
      .is('read_at', null)
  }

  function handleToggleSound() {
    const next = !soundOn
    setSoundOn(next)
    setOrderSoundEnabled(next)
    if (next) {
      unlockOrderAudio()
      playNewOrderSound()
    }
  }

  function handleItemClick(n: AppNotification) {
    if (!n.read_at) void markOneRead(n.id)
    setOpen(false)
    const target = resolveSafeRoute(restaurantId, n)
    if (onNavigateRequest && !onNavigateRequest(target)) return
    navigate(target)
  }

  function toneBadge(n: AppNotification) {
    const kind = detectEventKind(n)
    if (kind === 'delivered' || kind === 'plan_ok') {
      return 'bg-emerald-100 text-emerald-700 [.panel-dark_&]:bg-emerald-500/15 [.panel-dark_&]:text-emerald-300'
    }
    if (kind === 'payment') {
      return 'bg-sky-100 text-sky-700 [.panel-dark_&]:bg-sky-500/15 [.panel-dark_&]:text-sky-300'
    }
    if (kind === 'reopened') {
      return 'bg-amber-100 text-amber-700 [.panel-dark_&]:bg-amber-500/15 [.panel-dark_&]:text-amber-300'
    }
    if (kind === 'cancelled' || kind === 'plan_bad') {
      return 'bg-rose-100 text-rose-700 [.panel-dark_&]:bg-rose-500/15 [.panel-dark_&]:text-rose-300'
    }
    return 'bg-orange-100 text-orange-700 [.panel-dark_&]:bg-orange-500/15 [.panel-dark_&]:text-orange-300'
  }

  function toneIcon(n: AppNotification) {
    const kind = detectEventKind(n)
    if (kind === 'delivered' || kind === 'payment' || kind === 'plan_ok') return 'check'
    if (kind === 'cancelled' || kind === 'plan_bad') return 'close'
    return 'cart'
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadCount > 0 ? `Notificaciones (${unreadCount} sin leer)` : 'Notificaciones'}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 active:scale-95 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-800/90 [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:bg-slate-700"
      >
        <Icon name="bell" className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Centro de notificaciones"
          className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827] [.panel-dark_&]:text-slate-100"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 [.panel-dark_&]:border-slate-800">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 [.panel-dark_&]:text-white">Notificaciones</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700 [.panel-dark_&]:bg-orange-500/15 [.panel-dark_&]:text-orange-300">
                  {unreadCount} nuevas
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSound}
                title={soundOn ? 'Sonido de alertas activado' : 'Sonido de alertas silenciado'}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  soundOn
                    ? 'bg-emerald-50 text-emerald-700 [.panel-dark_&]:bg-emerald-500/15 [.panel-dark_&]:text-emerald-300'
                    : 'bg-slate-100 text-slate-500 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-400'
                }`}
              >
                {soundOn ? 'Sonido: ON' : 'Sonido: OFF'}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-xs font-semibold text-orange-600 hover:underline [.panel-dark_&]:text-orange-400"
                >
                  Leer todas
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto [.panel-dark_&]:divide-slate-800/80">
            {loading ? (
              <p className="p-6 text-center text-xs text-slate-500 [.panel-dark_&]:text-slate-400">Cargando avisos…</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                Aún no tienes notificaciones. Aquí verás tus pagos Yape y nuevos pedidos.
              </p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleItemClick(n)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 [.panel-dark_&]:hover:bg-slate-800/60 ${
                    !n.read_at ? 'bg-orange-50/40 [.panel-dark_&]:bg-orange-500/5' : ''
                  }`}
                >
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${toneBadge(n)}`}>
                    <Icon name={toneIcon(n)} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900 [.panel-dark_&]:text-white">{n.title}</p>
                      <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(n.created_at)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600 [.panel-dark_&]:text-slate-300">
                      {n.body}
                    </p>
                  </div>
                  {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-orange-500" aria-hidden="true" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}