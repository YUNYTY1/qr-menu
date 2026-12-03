import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { money, todayLima } from '@/lib/format'
import { prettyTitle } from '@/lib/text'
import { PAYMENT_LABELS, type DeliveryType, type PaymentMethod } from '@/lib/wa'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, ErrorBox, PageHeader, PageLoader, Pill, useToast } from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Form'
import { useRestaurant } from './RestaurantContext'
import { SectionGuide } from './SectionGuide'

interface OrderRow {
  id: string
  order_number: number
  daily_number: number | null
  branch_id: string | null
  customer_name: string
  customer_phone: string | null
  delivery_type: DeliveryType
  address: string | null
  reference: string | null
  payment_method: PaymentMethod
  cash_amount: string | null
  notes: string | null
  items: Array<{ id: string; name: string; price: number; qty: number }>
  total: number
  status: string
  payment_status?: 'pending' | 'paid'
  payment_confirmed_at?: string | null
  delivered_at?: string | null
  cancelled_at?: string | null
  cancel_reason?: string | null
  created_at: string
}

interface BranchRow { id: string; name: string; is_active: boolean }

type Range = 'today' | '7' | '30' | 'all'
type StaffAction =
  | 'confirm_payment'
  | 'mark_delivered'
  | 'confirm_and_deliver'
  | 'cancel_order'
  | 'reopen_order'
  | 'unconfirm_payment'

const PAGE = 30

const CANCEL_REASONS = [
  'Cliente no contesta',
  'Cancelado por el cliente',
  'Sin stock / insumo agotado',
  'Dirección o ubicación incorrecta',
  'Otro motivo',
]

/** Inicio del rango en hora de Lima (UTC-5, sin horario de verano) */
function rangeStart(range: Range): string | null {
  if (range === 'all') return null
  const back = range === 'today' ? 0 : range === '7' ? 6 : 29
  const d = new Date(`${todayLima()}T00:00:00-05:00`)
  d.setDate(d.getDate() - back)
  return d.toISOString()
}

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  canceled: 'Cancelado',
}

export default function OrdersPage() {
  const { restaurant, canWrite } = useRestaurant()
  const toast = useToast()
  const cur = restaurant.currency || 'S/'

  const [branches, setBranches] = useState<BranchRow[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [branch, setBranch] = useState<string>('all')
  const [range, setRange] = useState<Range>('7')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  const [busyOrderId, setBusyOrderId] = useState<string | null>(null)
  const [cancelingId, setCancelingId] = useState<string | null>(null)
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0])
  const [customReason, setCustomReason] = useState('')

  const reqId = useRef(0)

  useEffect(() => {
    let alive = true
    supabase
      .from('branches')
      .select('id,name,is_active')
      .eq('restaurant_id', restaurant.id)
      .order('name')
      .then(({ data }) => { if (alive && data) setBranches(data as BranchRow[]) })
    return () => { alive = false }
  }, [restaurant.id])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  async function fetchPage(from: number) {
    let q = supabase
      .from('orders')
      .select('*', { count: 'exact' })
      .eq('restaurant_id', restaurant.id)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1)

    if (branch === 'none') q = q.is('branch_id', null)
    else if (branch !== 'all') q = q.eq('branch_id', branch)

    const since = rangeStart(range)
    if (since) q = q.gte('created_at', since)

    if (debounced) q = q.ilike('customer_name', `%${debounced.replace(/[%_,()]/g, '')}%`)

    return q
  }

  useEffect(() => {
    const id = ++reqId.current
    setLoading(true)
    setError(null)
    fetchPage(0).then(({ data, error: err, count: c }) => {
      if (id !== reqId.current) return
      if (err) { setError(errMsg(err)); setLoading(false); return }
      setOrders((data ?? []) as OrderRow[])
      setCount(c ?? 0)
      setLoading(false)
    })
  }, [restaurant.id, branch, range, debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  // Actualización en tiempo real en la vista de Pedidos (sin F5)
  useEffect(() => {
    if (!restaurant.id) return

    const chName = `orders_live_${restaurant.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const ch = supabase
      .channel(chName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Partial<OrderRow> & { id: string }
            if (!updated?.id) return
            setOrders((prev) =>
              prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row))
            )
          } else if (payload.eventType === 'INSERT') {
            const incoming = payload.new as OrderRow
            if (!incoming?.id) return
            const matchesBranch =
              branch === 'all' ||
              (branch === 'none' && !incoming.branch_id) ||
              incoming.branch_id === branch
            const matchesSearch =
              !debounced ||
              incoming.customer_name.toLowerCase().includes(debounced.toLowerCase())
            const since = rangeStart(range)
            const matchesRange =
              !since || new Date(incoming.created_at).getTime() >= new Date(since).getTime()

            if (matchesBranch && matchesSearch && matchesRange) {
              setOrders((prev) => {
                if (prev.some((r) => r.id === incoming.id)) return prev
                return [incoming, ...prev]
              })
              setCount((c) => c + 1)
            }
          }
        }
      )
      .subscribe()

    return () => {
      void ch.unsubscribe()
      void supabase.removeChannel(ch)
    }
  }, [restaurant.id, branch, range, debounced])

  const summary = useMemo(() => {
    let paidTotal = 0
    let paidCount = 0
    let unpaidCount = 0
    let deliveredCount = 0
    let cancelledCount = 0

    for (const o of orders) {
      const amt = Number(o.total) || 0
      const isCancelled = o.status === 'cancelled' || o.status === 'canceled'
      const isDelivered = o.status === 'delivered'
      const isPaid = o.payment_status === 'paid'

      if (isCancelled) cancelledCount += 1
      if (isDelivered) deliveredCount += 1

      if (!isCancelled) {
        if (isPaid) {
          paidTotal += amt
          paidCount += 1
        } else {
          unpaidCount += 1
        }
      }
    }

    return { paidTotal, paidCount, unpaidCount, deliveredCount, cancelledCount }
  }, [orders])

  async function loadMore() {
    const id = ++reqId.current
    setLoadingMore(true)
    const { data, error: err } = await fetchPage(orders.length)
    if (id !== reqId.current) return
    setLoadingMore(false)
    if (err) { setError(errMsg(err)); return }
    setOrders((prev) => [...prev, ...((data ?? []) as OrderRow[])])
  }

  function reload() {
    const id = ++reqId.current
    setLoading(true)
    setError(null)
    fetchPage(0).then(({ data, error: err, count: c }) => {
      if (id !== reqId.current) return
      if (err) { setError(errMsg(err)); setLoading(false); return }
      setOrders((data ?? []) as OrderRow[])
      setCount(c ?? 0)
      setLoading(false)
    })
  }

  async function runStaffAction(
    orderId: string,
    action: StaffAction,
    cancelReason?: string
  ) {
    setBusyOrderId(orderId)
    try {
      const { data, error: err } = await supabase.rpc('update_order_lifecycle', {
        p_order_id: orderId,
        p_action: action,
        p_pin: null,
        p_cancel_reason: cancelReason ?? null,
      })
      if (err) throw err

      const updated = data as {
        status?: string
        payment_status?: 'pending' | 'paid'
        payment_confirmed_at?: string | null
        delivered_at?: string | null
        cancelled_at?: string | null
        cancel_reason?: string | null
      }

      setOrders((prev) =>
        prev.map((row) =>
          row.id === orderId
            ? {
                ...row,
                status: updated.status ?? row.status,
                payment_status: updated.payment_status ?? row.payment_status,
                payment_confirmed_at:
                  'payment_confirmed_at' in updated ? updated.payment_confirmed_at : row.payment_confirmed_at,
                delivered_at: 'delivered_at' in updated ? updated.delivered_at : row.delivered_at,
                cancelled_at: 'cancelled_at' in updated ? updated.cancelled_at : row.cancelled_at,
                cancel_reason: 'cancel_reason' in updated ? updated.cancel_reason : row.cancel_reason,
              }
            : row
        )
      )
      setCancelingId(null)
      setCustomReason('')
      toast('Pedido actualizado')
    } catch (e) {
      toast(errMsg(e))
    } finally {
      setBusyOrderId(null)
    }
  }

  const branchName = (id: string | null) =>
    id ? branches.find((b) => b.id === id)?.name ?? 'Sucursal eliminada' : null

  return (
    <div>
      <PageHeader
        title="Pedidos"
        subtitle="Historial de los pedidos que llegan desde tu carta, de todas tus sucursales."
      />

      <SectionGuide section="orders" restaurantId={restaurant.id} />

      {/* Filtros */}
      <div className="mb-4 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
        <div className="grid gap-2.5 sm:grid-cols-[1fr_200px_200px]">
          <Input
            placeholder="Buscar por nombre del cliente…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="!rounded-xl"
          />
          {branches.length > 0 ? (
            <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="!rounded-xl">
              <option value="all">Todas las sucursales</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}{b.is_active ? '' : ' (inactiva)'}</option>
              ))}
              <option value="none">Sin sucursal</option>
            </Select>
          ) : <span className="hidden sm:block" />}
          <Select value={range} onChange={(e) => setRange(e.target.value as Range)} className="!rounded-xl">
            <option value="today">Hoy</option>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="all">Todos</option>
          </Select>
        </div>
      </div>

      {loading && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      {!loading && !error && (
        <>
          {/* Resumen rápido de caja / operación */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
              <p className="text-[11px] font-semibold text-slate-500 [.panel-dark_&]:text-slate-400">Cobrado (vista)</p>
              <p className="mt-1 text-base font-extrabold text-emerald-700 [.panel-dark_&]:text-emerald-400">
                {money(cur, summary.paidTotal)}
              </p>
              <p className="text-[11px] text-slate-400">{summary.paidCount} pagados</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
              <p className="text-[11px] font-semibold text-slate-500 [.panel-dark_&]:text-slate-400">Por cobrar</p>
              <p className="mt-1 text-base font-extrabold text-slate-900 [.panel-dark_&]:text-white">
                {summary.unpaidCount}
              </p>
              <p className="text-[11px] text-slate-400">pedidos activos</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
              <p className="text-[11px] font-semibold text-slate-500 [.panel-dark_&]:text-slate-400">Entregados</p>
              <p className="mt-1 text-base font-extrabold text-slate-900 [.panel-dark_&]:text-white">
                {summary.deliveredCount}
              </p>
              <p className="text-[11px] text-slate-400">completados</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
              <p className="text-[11px] font-semibold text-slate-500 [.panel-dark_&]:text-slate-400">Cancelados</p>
              <p className="mt-1 text-base font-extrabold text-rose-700 [.panel-dark_&]:text-rose-400">
                {summary.cancelledCount}
              </p>
              <p className="text-[11px] text-slate-400">en la vista</p>
            </div>
          </div>

          <p className="mb-3 text-sm text-slate-500 [.panel-dark_&]:text-slate-400">
            {count} {count === 1 ? 'pedido' : 'pedidos'}
            {branch !== 'all' && branch !== 'none' ? ` en ${branchName(branch)}` : ''}
          </p>

          {orders.length === 0 && (
            <EmptyState
              title="No hay pedidos con estos filtros"
              hint="Cuando tus clientes hagan pedidos desde la carta, aparecerán aquí."
            />
          )}

          <div className="space-y-3">
            {orders.map((o) => {
              const open = openId === o.id
              const bName = branchName(o.branch_id)
              const units = o.items.reduce((s, i) => s + Number(i.qty), 0)
              const isClosed = o.status === 'delivered' || o.status === 'cancelled' || o.status === 'canceled'
              const isPaid = o.payment_status === 'paid'
              const busy = busyOrderId === o.id
              const paidAt = fmtDateTime(o.payment_confirmed_at)
              const deliveredAt = fmtDateTime(o.delivered_at)
              const cancelledAt = fmtDateTime(o.cancelled_at)

              return (
                <Card key={o.id} className="!p-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(open ? null : o.id)
                      if (cancelingId === o.id) setCancelingId(null)
                    }}
                    aria-expanded={open}
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-50 [.panel-dark_&]:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-xs font-bold text-white">
                          #{o.daily_number ?? o.order_number}
                        </span>
                        {bName && <Pill tone="slate">{bName}</Pill>}
                        <Pill tone="slate">{o.delivery_type === 'delivery' ? 'Delivery' : 'Recojo'}</Pill>
                        <Pill tone={o.status === 'delivered' ? 'green' : o.status === 'cancelled' || o.status === 'canceled' ? 'red' : 'amber'}>
                          {STATUS_LABEL[o.status] ?? o.status}
                        </Pill>
                        <Pill tone={isPaid ? 'green' : 'slate'}>
                          {isPaid ? 'Pagado' : 'Por cobrar'}
                        </Pill>
                      </div>
                      <p className="mt-1.5 truncate text-sm font-semibold text-slate-900 [.panel-dark_&]:text-white">
                        {o.customer_name}
                      </p>
                      <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                        {fmtDateTime(o.created_at)} · {units} {units === 1 ? 'producto' : 'productos'} · {PAYMENT_LABELS[o.payment_method]}
                      </p>
                    </div>
                    <p className="text-lg font-extrabold text-slate-900 [.panel-dark_&]:text-white">
                      {money(cur, Number(o.total))}
                    </p>
                  </button>

                  {open && (
                    <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 p-4 text-sm [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
                      {(o.status === 'cancelled' || o.status === 'canceled') && o.cancel_reason && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 [.panel-dark_&]:border-red-900/50 [.panel-dark_&]:bg-red-950/40 [.panel-dark_&]:text-red-300">
                          <span className="font-semibold">Motivo de cancelación:</span> {o.cancel_reason}
                        </div>
                      )}

                      <ul className="space-y-1.5 text-slate-800 [.panel-dark_&]:text-slate-200">
                        {o.items.map((i, k) => (
                          <li key={`${i.id}-${k}`} className="flex justify-between gap-3">
                            <span className="min-w-0 truncate">{i.qty}x {prettyTitle(i.name)}</span>
                            <span className="shrink-0 font-medium">{money(cur, Number(i.price) * Number(i.qty))}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="space-y-1 border-t border-slate-200 pt-3 text-slate-700 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:text-slate-300">
                        {o.customer_phone && <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Teléfono:</span> {o.customer_phone}</p>}
                        {o.delivery_type === 'delivery' && o.address && (
                          <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Dirección:</span> {o.address}{o.reference ? ` (Ref: ${o.reference})` : ''}</p>
                        )}
                        {o.payment_method === 'efectivo' && o.cash_amount && (
                          <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Paga con:</span> {cur} {o.cash_amount}</p>
                        )}
                        {o.notes && <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Indicaciones:</span> {o.notes}</p>}
                        {paidAt && <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Cobro confirmado:</span> {paidAt}</p>}
                        {deliveredAt && <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Entregado:</span> {deliveredAt}</p>}
                        {cancelledAt && <p><span className="font-semibold text-slate-900 [.panel-dark_&]:text-white">Cancelado:</span> {cancelledAt}</p>}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          to={`/pedido/${o.id}`}
                          target="_blank"
                          className="inline-flex rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:bg-slate-700"
                        >
                          Ver comanda ↗
                        </Link>

                        {canWrite && !isClosed && (
                          <>
                            {!isPaid && (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={busy}
                                onClick={() => runStaffAction(o.id, 'confirm_payment')}
                              >
                                Confirmar pago
                              </Button>
                            )}
                            <Button
                              size="sm"
                              loading={busy}
                              onClick={() =>
                                runStaffAction(o.id, !isPaid ? 'confirm_and_deliver' : 'mark_delivered')
                              }
                            >
                              {!isPaid ? 'Cobrado y entregado' : 'Marcar entregado'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => {
                                setCancelingId(cancelingId === o.id ? null : o.id)
                                setSelectedReason(CANCEL_REASONS[0])
                                setCustomReason('')
                              }}
                            >
                              Cancelar pedido
                            </Button>
                          </>
                        )}

                        {canWrite && isPaid && !isClosed && (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={busy}
                            onClick={() => runStaffAction(o.id, 'unconfirm_payment')}
                          >
                            Revertir cobro
                          </Button>
                        )}

                        {canWrite && isClosed && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busy}
                            onClick={() => runStaffAction(o.id, 'reopen_order')}
                          >
                            Reabrir pedido
                          </Button>
                        )}
                      </div>

                      {canWrite && !isClosed && cancelingId === o.id && (
                        <div className="space-y-2 rounded-xl border border-red-200 bg-white p-3 [.panel-dark_&]:border-red-900/50 [.panel-dark_&]:bg-slate-900">
                          <label className="block text-xs font-semibold text-slate-700 [.panel-dark_&]:text-slate-200">
                            Motivo de cancelación
                          </label>
                          <Select
                            value={selectedReason}
                            onChange={(e) => setSelectedReason(e.target.value)}
                            className="!rounded-lg !text-xs"
                          >
                            {CANCEL_REASONS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </Select>
                          {selectedReason === 'Otro motivo' && (
                            <Input
                              placeholder="Escribe el motivo..."
                              maxLength={200}
                              value={customReason}
                              onChange={(e) => setCustomReason(e.target.value)}
                              className="!rounded-lg !text-xs"
                            />
                          )}
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              loading={busy}
                              onClick={() => {
                                const reason = selectedReason === 'Otro motivo' ? customReason.trim() : selectedReason
                                if (!reason) return toast('Indica un motivo de cancelación.')
                                runStaffAction(o.id, 'cancel_order', reason)
                              }}
                            >
                              Confirmar cancelación
                            </Button>
                            <Button size="sm" variant="secondary" disabled={busy} onClick={() => setCancelingId(null)}>
                              Cerrar
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>

          {orders.length < count && (
            <div className="mt-5 flex justify-center">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                Cargar más ({count - orders.length} restantes)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}