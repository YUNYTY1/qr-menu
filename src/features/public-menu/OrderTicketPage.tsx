import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { money } from '@/lib/format'
import { prettyTitle } from '@/lib/text'
import { cleanPhone, googleMapsUrl, PAYMENT_LABELS, type DeliveryType, type PaymentMethod } from '@/lib/wa'

type OrderStatus = 'pending' | 'confirmed' | 'delivered' | 'cancelled' | 'canceled'
type PaymentStatus = 'pending' | 'paid'

interface TicketItemOption {
  id?: string
  name: string
  price_delta?: number | string | null
  group_name?: string | null
}

interface OrderRow {
  id: string
  order_number: number
  daily_number?: number | null
  branch?: string | null
  restaurant_id?: string
  customer_name: string
  customer_phone: string | null
  delivery_type: DeliveryType
  address: string | null
  reference: string | null
  latitude: number | null
  longitude: number | null
  payment_method: PaymentMethod
  cash_amount: string | null
  notes: string | null
  items: Array<{
    id: string
    name: string
    price: number
    qty: number
    image_url?: string | null
    options?: TicketItemOption[] | null
  }>
  total: number
  status?: OrderStatus
  payment_status?: PaymentStatus
  payment_confirmed_at?: string | null
  delivered_at?: string | null
  cancelled_at?: string | null
  cancel_reason?: string | null
  created_at: string
  restaurant?: { name: string; currency: string | null; logo_url: string | null } | null
  restaurants?: { name: string; currency: string | null; logo_url: string | null } | null
}

const CANCEL_REASONS = [
  'Cliente no contesta',
  'Cancelado por el cliente',
  'Sin stock / insumo agotado',
  'Dirección o ubicación incorrecta',
  'Otro motivo',
]

function fmtHoraLima(iso?: string | null): string | null {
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

function formatTicketItemTitle(name: string, options: TicketItemOption[] | null | undefined, cur: string): string {
  const base = prettyTitle(name)
  if (!Array.isArray(options) || options.length === 0) return base
  const parts = options
    .map((o) => {
      const optName = prettyTitle(o.name)
      const delta = Number(o.price_delta ?? 0)
      return delta > 0 ? `${optName} (+${money(cur, delta)})` : optName
    })
    .filter(Boolean)
  return parts.length > 0 ? `${base} [${parts.join(', ')}]` : base
}

export default function OrderTicketPage() {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<OrderRow | null>(null)
  const [loading, setLoading] = useState(true)

  const [riderOpen, setRiderOpen] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [verifiedPin, setVerifiedPin] = useState<string | null>(null)
  const [verifyingPin, setVerifyingPin] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [riderMsg, setRiderMsg] = useState<string | null>(null)
  const [riderErr, setRiderErr] = useState<string | null>(null)

  const [showCancelBox, setShowCancelBox] = useState(false)
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0])
  const [customReason, setCustomReason] = useState('')

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }

    let cancelled = false

    ;(async () => {
      setLoading(true)
      const { data, error } = await supabase.rpc('get_order_ticket', { p_id: id })
      if (cancelled) return

      if (error || !data) {
        if (error) console.error('Error cargando comanda:', error)
        setOrder(null)
        setLoading(false)
        return
      }

      const row = data as OrderRow
      setOrder({
        ...row,
        restaurant: row.restaurant ?? row.restaurants ?? null,
      })

      if (row.restaurant_id) {
        try {
          localStorage.removeItem(`underty_rider_pin_${row.restaurant_id}`)
        } catch {
          // ignorar errores de storage
        }
      }
      setVerifiedPin(null)
      setPinInput('')
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [id])

  async function handleVerifyPin() {
    if (!order) return
    setRiderErr(null)
    setRiderMsg(null)
    const clean = pinInput.trim()
    if (!/^[0-9]{6}$/.test(clean)) {
      setRiderErr('Ingresa el PIN de 6 dígitos del restaurante.')
      return
    }
    setVerifyingPin(true)
    try {
      const { data, error } = await supabase.rpc('verify_order_delivery_pin', {
        p_order_id: order.id,
        p_pin: clean,
      })
      if (error) throw error
      if (!data) {
        setRiderErr('PIN de 6 dígitos incorrecto para este restaurante.')
        return
      }
      setVerifiedPin(clean)
      setPinInput('')
    } catch (e: any) {
      setRiderErr(e?.message || 'No se pudo validar el PIN.')
    } finally {
      setVerifyingPin(false)
    }
  }

  async function runLifecycleAction(
    action: 'confirm_payment' | 'mark_delivered' | 'confirm_and_deliver' | 'cancel_order',
    cancelReason?: string
  ) {
    if (!order || !verifiedPin) return
    setRiderErr(null)
    setRiderMsg(null)
    setActionBusy(true)
    try {
      const { data, error } = await supabase.rpc('update_order_lifecycle', {
        p_order_id: order.id,
        p_action: action,
        p_pin: verifiedPin,
        p_cancel_reason: cancelReason ?? null,
      })
      if (error) throw error

      const updated = data as {
        status?: OrderStatus
        payment_status?: PaymentStatus
        payment_confirmed_at?: string | null
        delivered_at?: string | null
        cancelled_at?: string | null
        cancel_reason?: string | null
      }

      setOrder((prev) =>
        prev
          ? {
              ...prev,
              status: updated.status ?? prev.status,
              payment_status: updated.payment_status ?? prev.payment_status,
              payment_confirmed_at: updated.payment_confirmed_at ?? prev.payment_confirmed_at,
              delivered_at: updated.delivered_at ?? prev.delivered_at,
              cancelled_at: updated.cancelled_at ?? prev.cancelled_at,
              cancel_reason: updated.cancel_reason ?? prev.cancel_reason,
            }
          : prev
      )
      setShowCancelBox(false)
      setCustomReason('')
      setRiderMsg('Estado actualizado correctamente.')
    } catch (e: any) {
      const msg = e?.message || 'No se pudo actualizar el pedido.'
      setRiderErr(msg)
      if (msg.toLowerCase().includes('pin')) {
        setVerifiedPin(null)
      }
    } finally {
      setActionBusy(false)
    }
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f3e8dc] text-sm text-stone-600">Cargando comanda...</div>
  }

  if (!order) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f3e8dc] p-4 text-center text-sm text-stone-700">No se encontró este pedido.</div>
  }

  const restInfo = order.restaurant ?? order.restaurants ?? null
  const cur = restInfo?.currency || 'S/'
  const mapsLink = order.delivery_type === 'delivery' ? googleMapsUrl(order.latitude, order.longitude) : null
  const rawPhone = order.customer_phone?.trim() || ''
  const telDigits = rawPhone.replace(/\D/g, '')
  const waClientPhone = rawPhone ? cleanPhone(rawPhone) : ''
  const dateStr = fmtHoraLima(order.created_at) ?? ''
  const paidAtStr = fmtHoraLima(order.payment_confirmed_at)
  const deliveredAtStr = fmtHoraLima(order.delivered_at)
  const cancelledAtStr = fmtHoraLima(order.cancelled_at)

  const statusText =
    order.status === 'delivered'
      ? 'Entregado'
      : order.status === 'cancelled' || order.status === 'canceled'
      ? 'Cancelado'
      : order.status === 'confirmed'
      ? 'Confirmado'
      : 'Pendiente'

  const payText = order.payment_status === 'paid' ? 'Pago confirmado' : 'Pago por confirmar'
  const isClosed = order.status === 'delivered' || order.status === 'cancelled' || order.status === 'canceled'

  return (
    <div className="min-h-screen bg-[#f3e8dc] px-4 py-8 text-stone-900">
      <div className="mx-auto max-w-md overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="bg-stone-900 px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-orange-500 px-3 py-0.5 text-xs font-bold">
              PEDIDO #{order.daily_number ?? order.order_number}
            </span>
            <span className="text-xs text-stone-300">{dateStr}</span>
          </div>
          <h1 className="mt-2 text-xl font-bold">{restInfo?.name || 'Comanda digital'}</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-white">Estado: {statusText}</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-white">{payText}</span>
          </div>

          {(paidAtStr || deliveredAtStr || cancelledAtStr) && (
            <div className="mt-3 space-y-0.5 text-[11px] text-stone-300">
              {paidAtStr && <p>Cobro confirmado: {paidAtStr}</p>}
              {deliveredAtStr && <p>Entregado: {deliveredAtStr}</p>}
              {cancelledAtStr && <p>Cancelado: {cancelledAtStr}</p>}
            </div>
          )}

          {(order.status === 'cancelled' || order.status === 'canceled') && order.cancel_reason && (
            <p className="mt-2 rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
              Motivo: {order.cancel_reason}
            </p>
          )}
        </div>

        <div className="space-y-4 p-6">
          <div className="space-y-1.5 rounded-2xl bg-stone-50 p-4 text-sm">
            {order.branch && <p><span className="font-semibold">Sucursal:</span> {order.branch}</p>}
            <p><span className="font-semibold">Modalidad:</span> {order.delivery_type === 'delivery' ? 'Delivery' : 'Recojo en tienda'}</p>
            <p><span className="font-semibold">Cliente:</span> {order.customer_name}</p>
            {rawPhone && <p><span className="font-semibold">Teléfono:</span> {rawPhone}</p>}
            {order.delivery_type === 'delivery' && order.address && (
              <p>
                <span className="font-semibold">Dirección:</span> {order.address}
                {order.reference ? ` (Ref: ${order.reference})` : ''}
              </p>
            )}

            {(mapsLink || telDigits) && (
              <div className="flex flex-wrap gap-2 pt-2">
                {mapsLink && (
                  <a
                    href={mapsLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
                  >
                    Ver ubicación en Maps
                  </a>
                )}
                {telDigits && (
                  <a
                    href={`tel:${rawPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                  >
                    Llamar al cliente
                  </a>
                )}
                {waClientPhone && (
                  <a
                    href={`https://wa.me/${waClientPhone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    WhatsApp cliente
                  </a>
                )}
              </div>
            )}

            <p className="pt-1">
              <span className="font-semibold">Pago:</span> {PAYMENT_LABELS[order.payment_method]}
              {order.payment_method === 'efectivo' && order.cash_amount ? ` (paga con ${cur} ${order.cash_amount})` : ''}
            </p>
            {order.notes && <p><span className="font-semibold">Indicaciones:</span> {order.notes}</p>}
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Detalle</p>
            {order.items.map((item, i) => (
              <div key={`${item.id}-${i}`} className="flex items-center gap-3 border-b border-stone-100 pb-3 last:border-none">
                {item.image_url && (
                  <img src={item.image_url} alt={item.name} className="h-12 w-12 rounded-xl bg-stone-100 object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {item.qty}x {formatTicketItemTitle(item.name, item.options, cur)}
                  </p>
                  <p className="text-xs text-stone-500">{money(cur, item.price)} c/u</p>
                </div>
                <p className="text-sm font-bold">{money(cur, item.price * item.qty)}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-stone-200 pt-4">
            <span className="text-sm font-medium text-stone-500">Total estimado</span>
            <span className="text-2xl font-extrabold">{money(cur, order.total)}</span>
          </div>

          <div className="border-t border-stone-100 pt-3">
            <button
              type="button"
              onClick={() => {
                setRiderOpen((v) => !v)
                setRiderErr(null)
                setRiderMsg(null)
              }}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-center text-xs font-semibold text-stone-600 transition hover:bg-stone-100"
            >
              {riderOpen ? 'Ocultar control de reparto' : 'Control de entrega / Motorizado'}
            </button>

            {riderOpen && (
              <div className="mt-3 space-y-3 rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 text-sm">
                {!verifiedPin ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-stone-600">
                      Ingresa el PIN de 6 dígitos del local para habilitar las acciones de entrega y cobro.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="PIN de 6 dígitos"
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={verifyingPin}
                        onClick={handleVerifyPin}
                        className="shrink-0 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
                      >
                        {verifyingPin ? 'Validando...' : 'Validar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>PIN validado en esta boleta</span>
                      <button
                        type="button"
                        onClick={() => setVerifiedPin(null)}
                        className="underline hover:text-stone-800"
                      >
                        Bloquear
                      </button>
                    </div>

                    {!isClosed && (
                      <div className="grid gap-2">
                        {order.payment_status !== 'paid' && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => runLifecycleAction('confirm_payment')}
                            className="w-full rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Confirmar pago ({PAYMENT_LABELS[order.payment_method]})
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            runLifecycleAction(
                              order.payment_status !== 'paid' ? 'confirm_and_deliver' : 'mark_delivered'
                            )
                          }
                          className="w-full rounded-xl bg-orange-500 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
                        >
                          {order.payment_status !== 'paid' ? 'Cobrado y entregado' : 'Marcar entregado'}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => setShowCancelBox((v) => !v)}
                          className="w-full rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Reportar incidencia / Cancelar
                        </button>
                      </div>
                    )}

                    {showCancelBox && !isClosed && (
                      <div className="space-y-2 rounded-xl border border-red-200 bg-white p-3">
                        <label className="block text-xs font-semibold text-stone-700">Motivo</label>
                        <select
                          value={selectedReason}
                          onChange={(e) => setSelectedReason(e.target.value)}
                          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs"
                        >
                          {CANCEL_REASONS.map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                        {selectedReason === 'Otro motivo' && (
                          <input
                            type="text"
                            maxLength={200}
                            value={customReason}
                            onChange={(e) => setCustomReason(e.target.value)}
                            placeholder="Escribe el motivo corto..."
                            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs"
                          />
                        )}
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => {
                            const finalReason =
                              selectedReason === 'Otro motivo' ? customReason.trim() : selectedReason
                            if (!finalReason) {
                              setRiderErr('Escribe el motivo de cancelación.')
                              return
                            }
                            runLifecycleAction('cancel_order', finalReason)
                          }}
                          className="w-full rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Confirmar cancelación
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {riderMsg && <p className="rounded-lg bg-emerald-50 p-2 text-xs font-medium text-emerald-800">{riderMsg}</p>}
                {riderErr && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs font-medium text-red-700">{riderErr}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}