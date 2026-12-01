import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { useData } from '@/hooks/useData'
import { effStatus, one } from '@/lib/status'
import { fmtDate, money, todayLima } from '@/lib/format'
import { removeProof, uploadProof } from '@/lib/proofs'
import { cleanPhone } from '@/lib/wa'
import type { Payment, Plan, Subscription } from '@/types'
import {
  MENU_SETUP_FEE,
  MONTH_OPTIONS,
  monthsLabel,
  type BillingSettings,
  type PaymentOrder,
} from '@/types/billing'
import { Button } from '@/components/ui/Button'
import { Badge, Card, ErrorBox, PageHeader, PageLoader, Pill, useToast } from '@/components/ui/Feedback'
import { Field, Textarea } from '@/components/ui/Form'
import { useRestaurant } from './RestaurantContext'

const daysUntil = (iso: string) =>
  Math.ceil((Date.parse(`${iso}T00:00:00`) - Date.parse(`${todayLima()}T00:00:00`)) / 86400000)

function planFeatures(plan: Plan): string[] {
  const lim = plan.limits
  const items: string[] = [
    lim.max_products < 0 ? 'Productos ilimitados' : `Hasta ${lim.max_products} productos`,
    'Menú digital + código QR',
    'Pedidos por WhatsApp',
    'Importar carta con IA',
  ]
  if (lim.advanced_theme) items.push('Personalización avanzada')
  if (lim.promotions) items.push('Promociones')
  if (lim.stats || lim.branch_stats) items.push('Estadísticas')
  if (lim.max_branches > 0) {
    items.push(`Hasta ${lim.max_branches} sucursales`)
  } else {
    items.push('1 local principal')
  }
  return items
}

function StepTitle({ n, title, subtitle }: { n: number; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white shadow-xs">
        {n}
      </span>
      <div>
        <h2 className="text-base font-bold text-slate-900 [.panel-dark_&]:text-white">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">{subtitle}</p>}
      </div>
    </div>
  )
}

function CheckIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 111.414-1.42l2.543 2.544 6.543-6.544a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}

function SparklesIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
    </svg>
  )
}

function ArrowUpIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
    </svg>
  )
}

export default function PlanPage() {
  const { restaurant, reload: reloadCtx, isSuperadmin } = useRestaurant()
  const toast = useToast()
  const [params] = useSearchParams()
  const pago = params.get('pago')

  const { data, loading, error, reload } = useData(async () => {
    const id = restaurant.id
    const [sub, plans, settings, orders, payments] = await Promise.all([
      unwrap<any>(supabase.from('subscriptions').select('*, plans(*)').eq('restaurant_id', id).maybeSingle()),
      unwrap<Plan[]>(supabase.from('plans').select('*').eq('is_active', true).order('price')),
      unwrap<BillingSettings>(supabase.from('billing_settings').select('*').eq('id', 1).single()),
      unwrap<PaymentOrder[]>(supabase.from('payment_orders').select('*').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(8)),
      unwrap<Payment[]>(supabase.from('subscription_payments').select('*').eq('restaurant_id', id).order('paid_at', { ascending: false }).limit(6)),
    ])
    return { sub: sub as Subscription | null, plans, settings, orders, payments }
  }, [restaurant.id])

  const [planId, setPlanId] = useState('')
  const [months, setMonths] = useState<number>(1)
  const [setupMenu, setSetupMenu] = useState(false)
  const [showManual, setShowManual] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<'mp' | 'manual' | 'upgrade' | 'setup' | null>(null)
  const fileRef = useRef<HTMLInputElement>(null!)

  const [showUpgrade, setShowUpgrade] = useState(false)
  const [upFile, setUpFile] = useState<File | null>(null)
  const [upNote, setUpNote] = useState('')
  const upFileRef = useRef<HTMLInputElement>(null!)

  const [showSetup, setShowSetup] = useState(false)
  const [setupFile, setSetupFile] = useState<File | null>(null)
  const [setupNote, setSetupNote] = useState('')
  const setupFileRef = useRef<HTMLInputElement>(null!)

  useEffect(() => { if (data?.sub && !planId) setPlanId(data.sub.plan_id) }, [data, planId])

  const lastStatus = useRef<string | null>(null)
  useEffect(() => {
    if (pago !== 'ok' && pago !== 'pendiente') return
    let n = 0
    const t = setInterval(() => { reload(); if (++n >= 8) clearInterval(t) }, 5000)
    return () => clearInterval(t)
  }, [pago]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!data?.sub) return
    const key = `${effStatus(data.sub)}|${data.sub.plan_id}`
    if (lastStatus.current && lastStatus.current !== key) reloadCtx()
    lastStatus.current = key
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !data) return <PageLoader />
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={reload} />
  const { sub, plans, settings, orders, payments } = data
  const status = effStatus(sub)
  const current = one<Plan>(sub?.plans as any)
  const chosen = plans.find((p) => p.id === planId) ?? plans[0]

  const setupPrice = Number(settings.menu_setup_fee ?? MENU_SETUP_FEE)
  const baseTotal = chosen ? Math.round(Number(chosen.price) * months * 100) / 100 : 0
  const setupFee = chosen && setupMenu ? setupPrice : 0
  const total = Math.round((baseTotal + setupFee) * 100) / 100

  const days = sub?.end_date ? daysUntil(sub.end_date) : null
  const hasManual = !!(settings.yape_number || settings.bank_account)
  const contact = settings.contact_whatsapp ? cleanPhone(settings.contact_whatsapp) : null
  const gridCols = plans.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'

  const upgradeTarget = current ? plans.find((p) => Number(p.price) > Number(current.price)) : undefined
  const upgradeCost =
    current && upgradeTarget ? Math.round((Number(upgradeTarget.price) - Number(current.price)) * 100) / 100 : 0
  const pendingUpgrade = orders.some((o) => o.kind === 'upgrade' && o.status === 'pending')
  const canUpgrade = !!upgradeTarget && upgradeCost > 0 && status === 'activo' && !!sub?.end_date && !isSuperadmin

  // Solo se permite un pago de plan en revisión a la vez
  const pendingPlan = orders.some((o) => o.status === 'pending' && o.kind !== 'menu_setup')
  const pendingSetup = orders.some(
    (o) => o.status === 'pending' && (o.kind === 'menu_setup' || (o as { note?: string | null }).note?.startsWith('Incluye configuración de carta')),
  )
  const latestPaidSetup = orders.find((o) => o.kind === 'menu_setup' && o.status === 'paid')
  const canOrderSetup = (status === 'activo' || status === 'pendiente' || pendingPlan) && setupPrice > 0 && !isSuperadmin
  // Con el plan activo solo se renueva cuando faltan 3 días o menos
  const tooEarly = status === 'activo' && days !== null && days > 3
  const renewFrom = tooEarly && sub?.end_date
    ? new Date(Date.parse(`${sub.end_date}T00:00:00Z`) - 3 * 86400000).toISOString().slice(0, 10)
    : null
  const canPayPlan = !pendingPlan && !tooEarly

  async function payMP() {
    if (!chosen) return
    setBusy('mp')
    try {
      const { data: res, error } = await supabase.functions.invoke('create-checkout', {
        body: {
          restaurant_id: restaurant.id,
          plan_id: chosen.id,
          months,
          menu_setup: setupMenu,
          extra_amount: setupFee,
        },
      })
      if (error) {
        let msg = errMsg(error)
        if (error instanceof FunctionsHttpError) { try { msg = (await error.context.json()).error ?? msg } catch { /* */ } }
        throw new Error(msg)
      }
      window.location.href = res.url
    } catch (e) { toast(errMsg(e), 'error'); setBusy(null) }
  }

  async function sendUpgradeProof() {
    if (!upgradeTarget) return
    if (!upFile) return toast('Sube la captura de tu pago (Yape, Plin o transferencia).', 'error')
    setBusy('upgrade')
    try {
      const path = await uploadProof(restaurant.id, upFile)
      await unwrap(supabase.rpc('create_manual_upgrade_order', {
        p_restaurant: restaurant.id,
        p_plan: upgradeTarget.id,
        p_proof_path: path,
        p_note: upNote.trim() || null,
      })).catch(async (e) => {
        // No se registró el pago: se borra la imagen recién subida
        await removeProof(path)
        throw e
      })
      toast('Comprobante enviado. Activaremos tu mejora apenas lo confirmemos.')
      setUpFile(null); setUpNote(''); setShowUpgrade(false)
      if (upFileRef.current) upFileRef.current.value = ''
      reload()
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }

  async function sendSetupProof() {
    if (!setupFile) return toast('Sube la captura de tu pago (Yape, Plin o transferencia).', 'error')
    setBusy('setup')
    try {
      const path = await uploadProof(restaurant.id, setupFile)
      await unwrap(supabase.rpc('create_manual_setup_order', {
        p_restaurant: restaurant.id,
        p_proof_path: path,
        p_note: setupNote.trim() || null,
      })).catch(async (e) => {
        // No se registró el pago: se borra la imagen recién subida
        await removeProof(path)
        throw e
      })
      toast('Comprobante enviado. Te contactaremos para configurar tu carta apenas confirmemos el pago.')
      setSetupFile(null); setSetupNote(''); setShowSetup(false)
      if (setupFileRef.current) setupFileRef.current.value = ''
      reload()
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }

  async function sendProof() {
    if (!chosen) return
    if (!file) return toast('Sube la captura de tu pago (Yape, Plin o transferencia).', 'error')
    setBusy('manual')
    try {
      const path = await uploadProof(restaurant.id, file)
      await unwrap(supabase.rpc('create_manual_payment_order', {
        p_restaurant: restaurant.id,
        p_plan: chosen.id,
        p_months: months,
        p_proof_path: path,
        p_note: note.trim() || null,
        p_menu_setup: setupMenu,
      })).catch(async (e) => {
        // No se registró el pago: se borra la imagen recién subida
        await removeProof(path)
        throw e
      })
      toast('Comprobante enviado. Te activaremos el plan apenas lo confirmemos.')
      setFile(null); setNote(''); setSetupMenu(false); setShowManual(false)
      if (fileRef.current) fileRef.current.value = ''
      reload()
    } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }

  const orderTone = { pending: 'amber', paid: 'green', rejected: 'red', cancelled: 'slate' } as const
  const orderLabel = { pending: 'En revisión', paid: 'Pagado', rejected: 'Rechazado', cancelled: 'Cancelado' } as const

  const renderPaymentDetails = (
    amount: number,
    hint: string,
    inputRef: React.RefObject<HTMLInputElement>,
    onFile: (f: File | null) => void,
    noteVal: string,
    onNote: (v: string) => void,
    placeholder: string,
    isLoading: boolean,
    onSubmit: () => void,
  ) => (
    <div className="mt-4 space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3 [.panel-dark_&]:border-slate-800">
        <p className="text-sm font-medium text-slate-700 [.panel-dark_&]:text-slate-300">Transfiere o yapea el monto exacto:</p>
        <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-sm font-extrabold text-white">
          {money('S/', amount)}
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {settings.yape_number && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 [.panel-dark_&]:text-orange-400">Yape / Plin</p>
            <p className="mt-0.5 text-base font-bold text-slate-900 [.panel-dark_&]:text-white">{settings.yape_number}</p>
            {settings.yape_name && <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">{settings.yape_name}</p>}
          </div>
        )}
        {settings.bank_account && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 [.panel-dark_&]:text-slate-400">{settings.bank_name || 'Transferencia bancaria'}</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900 [.panel-dark_&]:text-white">{settings.bank_account}</p>
            {settings.bank_cci && <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">CCI: {settings.bank_cci}</p>}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">{hint}</p>

      <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-white p-3.5 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#111827]">
        <label className="block text-xs font-semibold text-slate-700 [.panel-dark_&]:text-slate-300">Captura del comprobante *</label>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-600 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-700 [.panel-dark_&]:text-slate-300"
        />
      </div>

      <Field label="Nota adicional (opcional)">
        <Textarea value={noteVal} maxLength={300} rows={2} onChange={(e) => onNote(e.target.value)} placeholder={placeholder} />
      </Field>

      <div className="flex justify-end">
        <Button loading={isLoading} onClick={onSubmit}>Enviar comprobante</Button>
      </div>
    </div>
  )

  return (
    <div className="max-w-4xl space-y-6 pb-10">
      <PageHeader title="Mi plan" subtitle="Administra tu suscripción, solicita ayuda con tu carta o renueva cuando quieras." />

      {pago === 'ok' && <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 [.panel-dark_&]:border-emerald-500/30 [.panel-dark_&]:bg-emerald-950/50 [.panel-dark_&]:text-emerald-200">¡Gracias! Estamos confirmando tu pago con Mercado Pago. Tu plan se actualiza en unos segundos.</p>}
      {pago === 'pendiente' && <p className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800 [.panel-dark_&]:border-sky-500/30 [.panel-dark_&]:bg-sky-950/50 [.panel-dark_&]:text-sky-200">Tu pago está pendiente en Mercado Pago. Apenas se apruebe, tu plan se activará solo.</p>}
      {pago === 'error' && <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 [.panel-dark_&]:border-rose-500/30 [.panel-dark_&]:bg-rose-950/50 [.panel-dark_&]:text-rose-200">El pago no se completó. Puedes intentarlo de nuevo o pagar por Yape.</p>}

      <Card className="relative overflow-hidden border-slate-200/90 bg-gradient-to-br from-white via-white to-slate-50/90 p-5 sm:p-6 [.panel-dark_&]:from-[#111827] [.panel-dark_&]:via-[#111827] [.panel-dark_&]:to-[#0d1322]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Suscripción actual</span>
              <Badge status={status} />
            </div>
            <div className="flex items-baseline gap-2.5">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 [.panel-dark_&]:text-white">{current?.name ?? 'Sin plan'}</p>
              {current && (
                <span className="text-sm font-semibold text-slate-500 [.panel-dark_&]:text-slate-400">
                  · {money('S/', Number(current.price))}/mes
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 [.panel-dark_&]:text-slate-300">
              {sub?.end_date
                ? `${status === 'pendiente' ? 'Tu período de prueba termina' : 'Vence'} el ${fmtDate(sub.end_date)}`
                : 'Sin fecha de vencimiento'}
            </p>
          </div>

          {days !== null && days >= 0 && (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
              <div className="text-right">
                <p className="text-2xl font-extrabold leading-none text-brand-600 [.panel-dark_&]:text-orange-400">{days}</p>
                <p className="mt-1 text-[11px] font-medium uppercase tracking-wide text-slate-500 [.panel-dark_&]:text-slate-400">
                  {days === 1 ? 'día restante' : 'días restantes'}
                </p>
              </div>
            </div>
          )}
        </div>

        {(status === 'vencido' || status === 'suspendido' || status === 'cancelado') && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 [.panel-dark_&]:border-amber-500/30 [.panel-dark_&]:bg-amber-950/50 [.panel-dark_&]:text-amber-200">
            Tu menú público está pausado temporalmente. Renueva tu plan abajo para reactivarlo; toda tu carta sigue guardada.
          </div>
        )}
      </Card>

      {(canUpgrade || canOrderSetup) && (
        <div className={`grid gap-4 ${canUpgrade && canOrderSetup ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
          {canUpgrade && upgradeTarget && current && sub?.end_date && (
            <Card className="flex flex-col justify-between border-brand-200/90 bg-gradient-to-br from-brand-50/70 via-white to-white p-5 [.panel-dark_&]:border-orange-500/30 [.panel-dark_&]:from-orange-950/20 [.panel-dark_&]:via-[#111827] [.panel-dark_&]:to-[#111827]">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
                      <ArrowUpIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700 [.panel-dark_&]:text-orange-400">Mejora inmediata</p>
                      <h3 className="text-base font-bold text-slate-900 [.panel-dark_&]:text-white">Sube a {upgradeTarget.name}</h3>
                    </div>
                  </div>
                  <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-800 [.panel-dark_&]:bg-orange-500/20 [.panel-dark_&]:text-orange-300">
                    {money('S/', upgradeCost)}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-600 [.panel-dark_&]:text-slate-300">
                  Pago único por la diferencia. Mantienes tu vencimiento del <strong className="font-semibold text-slate-800 [.panel-dark_&]:text-white">{fmtDate(sub.end_date)}</strong> y accedes de inmediato a {planFeatures(upgradeTarget).slice(-2).join(' y ').toLowerCase()}.
                </p>
              </div>

              <div className="mt-4 pt-2">
                {pendingUpgrade ? (
                  <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-800 [.panel-dark_&]:border-sky-500/30 [.panel-dark_&]:bg-sky-950/50 [.panel-dark_&]:text-sky-200">
                    Tu solicitud de mejora está en revisión. Activaremos el plan apenas confirmemos tu pago.
                  </p>
                ) : pendingPlan ? (
                  <p className="text-xs text-slate-600 [.panel-dark_&]:text-slate-400">
                    Tienes un pago en revisión. Podrás mejorar tu plan cuando lo confirmemos.
                  </p>
                ) : hasManual ? (
                  <Button className="w-full justify-center" onClick={() => setShowUpgrade((v) => !v)}>
                    {showUpgrade ? 'Ocultar formulario' : `Mejorar a ${upgradeTarget.name} por ${money('S/', upgradeCost)}`}
                  </Button>
                ) : (
                  <p className="text-xs text-slate-600 [.panel-dark_&]:text-slate-400">
                    Para mejorar tu plan, escríbenos
                    {contact ? <> por <a className="font-semibold text-brand-700 underline [.panel-dark_&]:text-orange-400" href={`https://wa.me/${contact}`} target="_blank" rel="noreferrer">WhatsApp</a></> : ''}.
                  </p>
                )}
              </div>

              {showUpgrade && hasManual && !pendingPlan &&
                renderPaymentDetails(
                  upgradeCost,
                  'Sube la captura del pago. Confirmamos y activamos tu mejora normalmente en pocas horas.',
                  upFileRef,
                  setUpFile,
                  upNote,
                  setUpNote,
                  'Ej.: pagué desde el Yape de Juan',
                  busy === 'upgrade',
                  sendUpgradeProof,
                )}
            </Card>
          )}

          {canOrderSetup && (
            <Card className="flex flex-col justify-between border-slate-200/90 bg-gradient-to-br from-orange-50/40 via-white to-white p-5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:from-slate-900/60 [.panel-dark_&]:via-[#111827] [.panel-dark_&]:to-[#111827]">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brand-400 shadow-xs [.panel-dark_&]:bg-slate-800">
                      <SparklesIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700 [.panel-dark_&]:text-orange-400">Servicio adicional</p>
                      <h3 className="text-base font-bold text-slate-900 [.panel-dark_&]:text-white">Configuramos tu carta</h3>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-extrabold text-white [.panel-dark_&]:bg-orange-600">
                    {money('S/', setupPrice)}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-600 [.panel-dark_&]:text-slate-300">
                  Subimos y ordenamos tus categorías, platos y precios por ti. Es un pago único independiente que <strong className="font-semibold text-slate-800 [.panel-dark_&]:text-white">no modifica tu plan ni tu vencimiento</strong>.
                </p>

                {latestPaidSetup && !pendingSetup && (
                  <p className="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 [.panel-dark_&]:bg-emerald-950/50 [.panel-dark_&]:text-emerald-300">
                    Pago confirmado el {fmtDate(latestPaidSetup.paid_at ?? latestPaidSetup.created_at)}. Nos pondremos en contacto contigo para dejar tu carta lista.
                  </p>
                )}
              </div>

              <div className="mt-4 pt-2">
                {pendingSetup ? (
                  <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-800 [.panel-dark_&]:border-sky-500/30 [.panel-dark_&]:bg-sky-950/50 [.panel-dark_&]:text-sky-200">
                    Tu solicitud está en revisión. Apenas aprobemos el pago te contactaremos para armar tu carta.
                  </p>
                ) : hasManual ? (
                  <Button
                    variant="secondary"
                    className="w-full justify-center border-slate-300 font-semibold hover:border-brand-500 hover:text-brand-700 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-100 [.panel-dark_&]:hover:border-orange-500 [.panel-dark_&]:hover:bg-slate-700"
                    onClick={() => setShowSetup((v) => !v)}
                  >
                    {showSetup ? 'Ocultar formulario' : `Solicitar configuración por ${money('S/', setupPrice)}`}
                  </Button>
                ) : (
                  <p className="text-xs text-slate-600 [.panel-dark_&]:text-slate-400">
                    Para pedir este servicio, escríbenos
                    {contact ? <> por <a className="font-semibold text-brand-700 underline [.panel-dark_&]:text-orange-400" href={`https://wa.me/${contact}`} target="_blank" rel="noreferrer">WhatsApp</a></> : ''}.
                  </p>
                )}
              </div>

              {showSetup && hasManual && !pendingSetup &&
                renderPaymentDetails(
                  setupPrice,
                  'Sube la captura del pago. Apenas lo confirmemos, te escribiremos para recibir tu carta y configurarla.',
                  setupFileRef,
                  setSetupFile,
                  setupNote,
                  setSetupNote,
                  'Ej.: tengo mi carta en PDF o fotos por WhatsApp',
                  busy === 'setup',
                  sendSetupProof,
                )}
            </Card>
          )}
        </div>
      )}

      {isSuperadmin && (
        <p className="rounded-2xl border border-slate-200 bg-slate-100/80 p-3.5 text-sm text-slate-600 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-slate-900/80 [.panel-dark_&]:text-slate-300">
          Estás viendo este panel como Grupo Underty. Los comprobantes de clientes se aprueban desde “Pagos”.
        </p>
      )}

      <Card className="space-y-6 p-5 sm:p-6">
        <div className="space-y-3">
          <StepTitle n={1} title="Elige tu plan" subtitle="Selecciona el plan que mejor se adapte a tu local." />
          <div className={`grid gap-3.5 ${gridCols}`}>
            {plans.map((p) => {
              const selected = chosen?.id === p.id
              const isCurrent = current?.id === p.id
              const features = planFeatures(p)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlanId(p.id)}
                  className={`relative flex flex-col justify-between rounded-2xl border p-4 sm:p-5 text-left transition ${
                    selected
                      ? 'border-brand-500 bg-brand-50/40 ring-2 ring-brand-500/20 shadow-xs [.panel-dark_&]:bg-orange-500/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d] [.panel-dark_&]:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-base font-extrabold text-slate-900 [.panel-dark_&]:text-white">{p.name}</p>
                      {isCurrent && <Pill tone="green">Actual</Pill>}
                    </div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold tracking-tight text-brand-600 [.panel-dark_&]:text-orange-400">
                        S/ {Number(p.price).toFixed(0)}
                      </span>
                      <span className="text-xs font-medium text-slate-500 [.panel-dark_&]:text-slate-400">/ mes</span>
                    </div>
                    <ul className="mt-4 space-y-2 border-t border-slate-200/80 pt-3.5 text-xs text-slate-600 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:text-slate-300">
                      {features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 [.panel-dark_&]:bg-orange-500/15 [.panel-dark_&]:text-orange-400">
                            <CheckIcon className="h-3 w-3" />
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5 [.panel-dark_&]:border-slate-800">
          <StepTitle n={2} title="Elige el periodo" subtitle="Renueva por meses o asegura varios meses juntos." />
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {MONTH_OPTIONS.map((m) => {
              const active = months === m
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'border-brand-500 bg-brand-600 text-white shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#0b101d] [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:bg-slate-800'
                  }`}
                >
                  {monthsLabel(m)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5 [.panel-dark_&]:border-slate-800">
          <StepTitle n={3} title="Adicional opcional" subtitle="Si quieres, nosotros subimos y ordenamos tus productos." />
          <label
            className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 transition ${
              setupMenu
                ? 'border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/20 [.panel-dark_&]:bg-orange-500/10'
                : 'border-slate-200 bg-white hover:border-slate-300 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d] [.panel-dark_&]:hover:border-slate-700'
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={setupMenu}
                onChange={(e) => setSetupMenu(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <div>
                <p className="text-sm font-bold text-slate-900 [.panel-dark_&]:text-white">¿Quieres que configuremos tu carta?</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 [.panel-dark_&]:text-slate-400">
                  Subimos y ordenamos tus productos, categorías y precios por ti. Si prefieres cargarla tú mismo, déjalo sin marcar.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-brand-100/80 px-2.5 py-1 text-xs font-extrabold text-brand-800 [.panel-dark_&]:bg-orange-500/20 [.panel-dark_&]:text-orange-300">
              + {money('S/', setupPrice)}
            </span>
          </label>
        </div>

        <div className="space-y-4 border-t border-slate-100 pt-5 [.panel-dark_&]:border-slate-800">
          <StepTitle n={4} title="Resumen y pago" />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-5 py-4 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
            <div>
              <p className="text-sm font-semibold text-slate-800 [.panel-dark_&]:text-slate-100">
                Total a pagar · Plan {chosen?.name} ({monthsLabel(months)})
              </p>
              {setupMenu ? (
                <p className="mt-0.5 text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                  Plan: {money('S/', baseTotal)} + Configuración de carta: {money('S/', setupFee)}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-slate-500 [.panel-dark_&]:text-slate-400">Sin adicionales incluidos</p>
              )}
            </div>
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 [.panel-dark_&]:text-white">{money('S/', total)}</span>
          </div>

          {pendingPlan && (
            <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-sm font-medium text-sky-800 [.panel-dark_&]:border-sky-500/30 [.panel-dark_&]:bg-sky-950/50 [.panel-dark_&]:text-sky-200">
              Recibimos tu comprobante y está en revisión. Podrás enviar otro pago cuando lo confirmemos o lo rechacemos.
            </p>
          )}

          {!pendingPlan && tooEarly && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-700 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d] [.panel-dark_&]:text-slate-300">
              Tu plan está activo. Podrás renovarlo desde el <strong>{fmtDate(renewFrom)}</strong> (3 días antes de que venza).
            </p>
          )}

          <div className={canPayPlan ? 'flex flex-wrap gap-3' : 'hidden'}>
            {settings.mp_enabled && (
              <Button loading={busy === 'mp'} disabled={total <= 0} onClick={payMP}>
                Pagar con tarjeta (Mercado Pago)
              </Button>
            )}
            {hasManual && (
              <Button
                variant={settings.mp_enabled ? 'secondary' : 'primary'}
                className="px-5 py-2.5 text-sm font-bold"
                onClick={() => setShowManual((v) => !v)}
              >
                {showManual ? 'Ocultar datos de pago' : `Pagar ${money('S/', total)} con Yape / transferencia`}
              </Button>
            )}
          </div>

          {!settings.mp_enabled && !hasManual && (
            <p className="text-sm text-slate-600 [.panel-dark_&]:text-slate-400">
              Para pagar, escríbenos
              {contact ? <> por <a className="font-semibold text-brand-700 underline [.panel-dark_&]:text-orange-400" href={`https://wa.me/${contact}`} target="_blank" rel="noreferrer">WhatsApp</a></> : ''} y te indicamos cómo.
            </p>
          )}

          {showManual && hasManual && canPayPlan &&
            renderPaymentDetails(
              total,
              'Sube la captura del pago. Confirmamos y activamos tu plan normalmente en pocas horas.',
              fileRef,
              setFile,
              note,
              setNote,
              'Ej.: pagué desde el Yape de Juan',
              busy === 'manual',
              sendProof,
            )}
        </div>
      </Card>

      {orders.length > 0 && (
        <Card className="p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 [.panel-dark_&]:text-white">Historial de pagos</h2>
            {payments.length > 0 && (
              <span className="text-xs text-slate-400">
                Último confirmado: {fmtDate(payments[0].paid_at)} · {money('S/', Number(payments[0].amount))}
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100 [.panel-dark_&]:divide-slate-800">
            {orders.map((o) => {
              const kindText =
                o.kind === 'upgrade'
                  ? 'Mejora de plan'
                  : o.kind === 'menu_setup'
                    ? 'Configuración de carta'
                    : `Suscripción · ${monthsLabel(o.months)}`
              return (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 [.panel-dark_&]:text-white">{money('S/', Number(o.amount))}</span>
                      <span className="text-slate-300 [.panel-dark_&]:text-slate-600">•</span>
                      <span className="font-medium text-slate-700 [.panel-dark_&]:text-slate-200">{kindText}</span>
                    </div>
                    <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                      {fmtDate(o.created_at)} · {o.provider === 'mercadopago' ? 'Tarjeta' : 'Yape / transferencia'}
                      {o.kind === 'menu_setup' && o.status === 'paid' ? ' · Nos pondremos en contacto para configurar tu carta' : ''}
                      {o.review_note ? ` · ${o.review_note}` : ''}
                    </p>
                  </div>
                  <Pill tone={orderTone[o.status]}>{orderLabel[o.status]}</Pill>
                </div>
              )
            })}
          </div>
        </Card>
      )}
    </div>
  )
}