export interface OrderLine {
  name: string
  price: number
  qty: number
}

export type DeliveryType = 'delivery' | 'pickup'
export type PaymentMethod = 'yape_plin' | 'efectivo' | 'tarjeta'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  yape_plin: 'Yape / Plin',
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
}

// ✏️ ICONOS DEL MENSAJE DE WHATSAPP: cambia aquí lo que está entre comillas.
const ICONOS = {
  pedido: '🔔',
  productos: '🛒',
  total: '💰',
  pago: '💳',
  delivery: '🛵',
  recojo: '🛍️',
  cliente: '👤',
  telefono: '📞',
  direccion: '🏠',
  referencia: '📌',
  gps: '📍',
  notas: '📝',
  ticket: '🧾',
}

export function cleanPhone(raw: string): string {
  const d = raw.replace(/\D/g, '')
  if (!d) return ''
  const cc = (import.meta.env.VITE_DEFAULT_COUNTRY_CODE ?? '51').replace(/\D/g, '')
  if (d.length <= 9 && cc) return cc + d
  return d
}

export function googleMapsUrl(lat?: number | null, lng?: number | null): string | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  return `https://www.google.com/maps?q=${lat},${lng}`
}

export function buildOrderMessage(o: {
  restaurant: string
  branch?: string | null
  orderNumber?: number | null
  ticketUrl?: string | null
  locationUrl?: string | null
  deliveryType: DeliveryType
  deliveryZoneName?: string | null
  deliveryZonePrice?: number | null
  customerName: string
  customerPhone?: string
  address?: string
  reference?: string
  paymentMethod: PaymentMethod
  cashAmount?: string
  lines: OrderLine[]
  total: number
  currency: string
  notes?: string
}): string {
  // "> " al inicio de una línea crea el bloque con barrita en WhatsApp.
  // Se quitan los saltos de línea para que el texto no se salga del bloque.
  const quote = (text: string) => `> ${text.replace(/\s*\n\s*/g, ' ')}`

  const rows = o.lines.map((l) =>
    quote(`${l.qty}x ${l.name} — ${o.currency} ${(l.price * l.qty).toFixed(2)}`),
  )
  const phone = o.customerPhone?.trim() || ''
  const address = o.address?.trim() || ''
  const reference = o.reference?.trim() || ''
  const notes = o.notes?.trim() || ''
  const isDelivery = o.deliveryType === 'delivery'
  const zoneName = o.deliveryZoneName?.trim() || ''
  const hasZonePrice =
    isDelivery && typeof o.deliveryZonePrice === 'number' && Number.isFinite(o.deliveryZonePrice) && o.deliveryZonePrice > 0

  const deliveryHeader = isDelivery
    ? zoneName
      ? `${ICONOS.delivery} *DELIVERY (${zoneName})*`
      : `${ICONOS.delivery} *DELIVERY*`
    : `${ICONOS.recojo} *RECOJO EN TIENDA*`

  const payment =
    o.paymentMethod === 'efectivo' && o.cashAmount?.trim()
      ? `Efectivo (paga con ${o.currency} ${o.cashAmount.trim()})`
      : PAYMENT_LABELS[o.paymentMethod]

  return [
    `${ICONOS.pedido} *NUEVO PEDIDO${o.orderNumber ? ` #${o.orderNumber}` : ''}*`,
    `_${o.restaurant.trim()}${o.branch ? ` (${o.branch.trim()})` : ''}_`,
    '',
    `${ICONOS.productos} *PRODUCTOS*`,
    ...rows,
    ...(hasZonePrice
      ? [quote(`${ICONOS.delivery} Delivery${zoneName ? ` (${zoneName})` : ''} — ${o.currency} ${o.deliveryZonePrice!.toFixed(2)}`)]
      : []),
    '',
    `${ICONOS.total} *TOTAL ESTIMADO: ${o.currency} ${o.total.toFixed(2)}*`,
    `${ICONOS.pago} *Pago:* ${payment}`,
    '',
    deliveryHeader,
    quote(`${ICONOS.cliente} ${o.customerName.trim()}`),
    ...(phone ? [quote(`${ICONOS.telefono} ${phone}`)] : []),
    ...(isDelivery && address ? [quote(`${ICONOS.direccion} ${address}`)] : []),
    ...(isDelivery && reference ? [quote(`${ICONOS.referencia} Ref: ${reference}`)] : []),
    ...(notes ? ['', `${ICONOS.notas} *Indicaciones:*`, quote(notes)] : []),
    ...(isDelivery && o.locationUrl ? ['', `${ICONOS.gps} *Ubicación:*`, o.locationUrl] : []),
    ...(o.ticketUrl ? ['', `${ICONOS.ticket} *Ver Boleta:*`, o.ticketUrl] : []),
    '',
    `_Pedido gestionado con *TuCartaPe*_`,
  ].join('\n')
}

export const whatsappUrl = (phone: string, text: string) =>
  `https://api.whatsapp.com/send?phone=${cleanPhone(phone)}&text=${encodeURIComponent(text)}`