import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { useData } from '@/hooks/useData'
import { proofUrl } from '@/lib/proofs'
import { fmtDate, money } from '@/lib/format'
import { monthsLabel, type BillingSettings, type PaymentOrder } from '@/types/billing'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, ErrorBox, PageHeader, PageLoader, Pill, useToast } from '@/components/ui/Feedback'
import { Field, Input, Textarea } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'

const isUpgrade = (o: PaymentOrder) => o.kind === 'upgrade'
const isMenuSetup = (o: PaymentOrder) => o.kind === 'menu_setup'
// Pago de plan que además incluye la configuración de carta (la marca la pone el servidor en la nota)
const includesSetup = (o: PaymentOrder) =>
  !isMenuSetup(o) && !!(o as { note?: string | null }).note?.startsWith('Incluye configuración de carta')

export default function PaymentsPage() {
  const toast = useToast()
  const { data, loading, error, reload } = useData(async () => {
    const sel = '*, restaurants(name,slug), plans(name)'
    const [pending, history, settings] = await Promise.all([
      unwrap<PaymentOrder[]>(supabase.from('payment_orders').select(sel).eq('status', 'pending').eq('provider', 'manual').order('created_at')),
      unwrap<PaymentOrder[]>(supabase.from('payment_orders').select(sel).neq('status', 'pending').order('created_at', { ascending: false }).limit(15)),
      unwrap<BillingSettings>(supabase.from('billing_settings').select('*').eq('id', 1).single()),
    ])
    const urls: Record<string, string | null> = {}
    await Promise.all(pending.map(async (o) => { urls[o.id] = o.proof_path ? await proofUrl(o.proof_path) : null }))
    return { pending, history, settings, urls }
  }, [])

  const [busy, setBusy] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<PaymentOrder | null>(null)
  const [reason, setReason] = useState('')
  const [zoom, setZoom] = useState<string | null>(null)

  async function approve(o: PaymentOrder) {
    setBusy(o.id)
    try {
      await unwrap(supabase.rpc('approve_payment_order', { p_order: o.id }))
      toast(
        isMenuSetup(o)
          ? 'Pago aprobado: configuración de carta registrada'
          : isUpgrade(o)
            ? 'Mejora aprobada: plan actualizado'
            : 'Pago aprobado: plan activado',
      )
      reload()
    }
    catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }
  async function reject() {
    if (!rejecting) return
    setBusy(rejecting.id)
    try { await unwrap(supabase.rpc('reject_payment_order', { p_order: rejecting.id, p_note: reason || null })); toast('Pago rechazado'); setRejecting(null); setReason(''); reload() }
    catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Pagos" subtitle="Confirma los comprobantes de Yape/transferencia y configura cómo cobras." />
      {loading && !data && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-900 [.panel-dark_&]:text-white">Por confirmar ({data.pending.length})</h2>
            {data.pending.length === 0 && <EmptyState title="No hay pagos por confirmar" hint="Cuando un cliente suba un comprobante aparecerá aquí." />}
            <div className="grid gap-4 md:grid-cols-2">
              {data.pending.map((o) => (
                <Card key={o.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/superadmin/restaurants/${o.restaurant_id}`} className="font-semibold text-brand-700 hover:underline [.panel-dark_&]:text-orange-400">
                        {o.restaurants?.name}
                      </Link>
                      <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                        {fmtDate(o.created_at)} · {isMenuSetup(o) ? 'Servicio adicional' : isUpgrade(o) ? `Mejora a Plan ${o.plans?.name}` : `Plan ${o.plans?.name} · ${monthsLabel(o.months)}`}
                      </p>
                      {isUpgrade(o) && <div className="mt-1.5"><Pill tone="amber">Mejora de plan</Pill></div>}
                      {isMenuSetup(o) && <div className="mt-1.5"><Pill tone="green">Configuración de carta</Pill></div>}
                      {includesSetup(o) && <div className="mt-1.5"><Pill tone="green">Incluye configuración de carta</Pill></div>}
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 [.panel-dark_&]:text-white">{money('S/', Number(o.amount))}</p>
                  </div>
                  {data.urls[o.id]
                    ? (
                      <button onClick={() => setZoom(data.urls[o.id])} className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
                        <img src={data.urls[o.id]!} alt="Comprobante" className="max-h-56 w-full object-contain" />
                      </button>
                    )
                    : <p className="text-sm text-red-600 [.panel-dark_&]:text-rose-400">No se pudo cargar el comprobante.</p>}
                  {o.note && <p className="rounded-lg bg-slate-50 p-2 text-sm text-slate-600 [.panel-dark_&]:bg-[#0b101d] [.panel-dark_&]:text-slate-300">“{o.note}”</p>}
                  {isUpgrade(o) && (
                    <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 [.panel-dark_&]:bg-amber-950/50 [.panel-dark_&]:text-amber-200">
                      Al aprobar, el plan cambia a {o.plans?.name} y la fecha de vencimiento se mantiene igual.
                    </p>
                  )}
                  {isMenuSetup(o) && (
                    <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 [.panel-dark_&]:bg-emerald-950/50 [.panel-dark_&]:text-emerald-200">
                      Al aprobar, se registra como ingreso de configuración. El plan y la fecha de vencimiento no cambian.
                    </p>
                  )}
                  <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">Verifica en tu Yape/banco que llegaron exactamente {money('S/', Number(o.amount))} antes de aprobar.</p>
                  <div className="flex gap-2">
                    <Button loading={busy === o.id} onClick={() => approve(o)}>
                      {isMenuSetup(o) ? 'Aprobar configuración' : isUpgrade(o) ? 'Aprobar y mejorar plan' : 'Aprobar y activar'}
                    </Button>
                    <Button variant="secondary" disabled={busy === o.id} onClick={() => { setRejecting(o); setReason('') }}>Rechazar</Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-900 [.panel-dark_&]:text-white">Historial reciente</h2>
            <Card className="!p-0">
              {data.history.length === 0 ? <p className="p-5 text-sm text-slate-500 [.panel-dark_&]:text-slate-400">Sin movimientos.</p> : (
                <div className="divide-y divide-slate-100 [.panel-dark_&]:divide-slate-800">
                  {data.history.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm text-slate-700 [.panel-dark_&]:text-slate-200">
                      <span>
                        <strong className="text-slate-900 [.panel-dark_&]:text-white">{o.restaurants?.name}</strong>
                        {isMenuSetup(o)
                          ? ' · Configuración de carta'
                          : ` · ${o.plans?.name} · ${isUpgrade(o) ? 'Mejora de plan' : monthsLabel(o.months)}`}
                        {includesSetup(o) && <strong className="text-emerald-700 [.panel-dark_&]:text-emerald-300"> + Configuración de carta</strong>}
                        {' · '}{o.provider === 'mercadopago' ? 'Tarjeta' : 'Manual'}
                        <span className="ml-2 text-xs text-slate-400">{fmtDate(o.created_at)}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <strong className="text-slate-900 [.panel-dark_&]:text-white">{money('S/', Number(o.amount))}</strong>
                        <Pill tone={o.status === 'paid' ? 'green' : o.status === 'rejected' ? 'red' : 'slate'}>{{ paid: 'Pagado', rejected: 'Rechazado', cancelled: 'Cancelado', pending: 'Pendiente' }[o.status]}</Pill>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>

          <SettingsForm initial={data.settings} onSaved={reload} />
        </>
      )}

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Rechazar pago"
        footer={<><Button variant="secondary" onClick={() => setRejecting(null)}>Cancelar</Button><Button variant="danger" loading={busy === rejecting?.id} onClick={reject}>Rechazar</Button></>}>
        <Field label="Motivo (lo verá el cliente)"><Textarea value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: el monto no coincide con lo recibido" /></Field>
      </Modal>
      <Modal open={!!zoom} onClose={() => setZoom(null)} title="Comprobante" size="lg">
        {zoom && <img src={zoom} alt="Comprobante" className="mx-auto max-h-[70vh] object-contain" />}
      </Modal>
    </div>
  )
}

function SettingsForm({ initial, onSaved }: { initial: BillingSettings; onSaved: () => void }) {
  const toast = useToast()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  useEffect(() => setF(initial), [initial])
  const set = (k: keyof BillingSettings) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function save() {
    const trial = Number(f.trial_days)
    const setupFee = Number(f.menu_setup_fee)
    if (!Number.isInteger(trial) || trial < 0 || trial > 60) return toast('Los días de prueba deben estar entre 0 y 60.', 'error')
    if (Number.isNaN(setupFee) || setupFee < 0) return toast('El precio de configuración de carta debe ser 0 o mayor.', 'error')
    setBusy(true)
    try {
      await unwrap(supabase.from('billing_settings').update({
        trial_days: trial,
        menu_setup_fee: Math.round(setupFee * 100) / 100,
        mp_enabled: f.mp_enabled,
        yape_number: f.yape_number || null, yape_name: f.yape_name || null,
        bank_name: f.bank_name || null, bank_account: f.bank_account || null, bank_cci: f.bank_cci || null,
        contact_whatsapp: f.contact_whatsapp || null,
      }).eq('id', 1))
      toast('Configuración guardada'); onSaved()
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
  }

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-slate-900 [.panel-dark_&]:text-white">Cómo cobras</h2>
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Días de prueba gratis" hint="Para clientes que se registran solos (0 = sin prueba)"><Input type="number" min={0} max={60} value={f.trial_days} onChange={set('trial_days')} /></Field>
          <Field label="Precio configuración de carta (S/)" hint="Cobro único por subir y ordenar la carta del cliente"><Input type="number" min={0} step="0.5" value={f.menu_setup_fee ?? 5} onChange={set('menu_setup_fee')} /></Field>
          <Field label="Tu WhatsApp de contacto"><Input value={f.contact_whatsapp ?? ''} inputMode="tel" onChange={set('contact_whatsapp')} /></Field>
          <Field label="Número de Yape / Plin"><Input value={f.yape_number ?? ''} inputMode="tel" onChange={set('yape_number')} /></Field>
          <Field label="Nombre del titular de Yape"><Input value={f.yape_name ?? ''} onChange={set('yape_name')} /></Field>
          <Field label="Banco"><Input value={f.bank_name ?? ''} onChange={set('bank_name')} /></Field>
          <Field label="Número de cuenta"><Input value={f.bank_account ?? ''} onChange={set('bank_account')} /></Field>
          <Field label="CCI (opcional)"><Input value={f.bank_cci ?? ''} onChange={set('bank_cci')} /></Field>
        </div>
        <Button loading={busy} onClick={save}>Guardar</Button>
      </Card>
    </section>
  )
}