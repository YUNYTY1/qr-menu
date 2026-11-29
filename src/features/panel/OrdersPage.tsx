import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { money, todayLima } from '@/lib/format'
import { prettyTitle } from '@/lib/text'
import { PAYMENT_LABELS, type DeliveryType, type PaymentMethod } from '@/lib/wa'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, ErrorBox, PageHeader, PageLoader, Pill } from '@/components/ui/Feedback'
import { Input, Select } from '@/components/ui/Form'
import { useRestaurant } from './RestaurantContext'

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
  created_at: string
}

interface BranchRow { id: string; name: string; is_active: boolean }

type Range = 'today' | '7' | '30' | 'all'

const PAGE = 30

/** Inicio del rango en hora de Lima (UTC-5, sin horario de verano) */
function rangeStart(range: Range): string | null {
  if (range === 'all') return null
  const back = range === 'today' ? 0 : range === '7' ? 6 : 29
  const d = new Date(`${todayLima()}T00:00:00-05:00`)
  d.setDate(d.getDate() - back)
  return d.toISOString()
}

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  canceled: 'Cancelado',
}

export default function OrdersPage() {
  const { restaurant } = useRestaurant()
  const cur = restaurant.currency || 'S/'

  const [branches, setBranches] = useState<BranchRow[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [branch, setBranch] = useState<string>('all') // 'all' | 'none' | id de sucursal
  const [range, setRange] = useState<Range>('7')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const reqId = useRef(0)

  // Sucursales del restaurante (para el filtro y para mostrar el nombre en cada pedido)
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

  // Pequeña espera al escribir en el buscador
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

  // Al cambiar un filtro se vuelve a cargar desde el principio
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

  const branchName = (id: string | null) =>
    id ? branches.find((b) => b.id === id)?.name ?? 'Sucursal eliminada' : null

  return (
    <div>
      <PageHeader
        title="Pedidos"
        subtitle="Historial de los pedidos que llegan desde tu carta, de todas tus sucursales."
      />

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
              return (
                <Card key={o.id} className="!p-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : o.id)}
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
                        {STATUS_LABEL[o.status] && <Pill tone="amber">{STATUS_LABEL[o.status]}</Pill>}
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
                      </div>
                      <Link
                        to={`/pedido/${o.id}`}
                        target="_blank"
                        className="inline-flex rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:bg-slate-700"
                      >
                        Ver comanda ↗
                      </Link>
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