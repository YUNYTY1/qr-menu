import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, Textarea } from '@/components/ui/Form'
import { money } from '@/lib/format'

// ✏️ Imagen de tu QR de Yape. Guárdala en la carpeta public/pago/ del proyecto.
// Si el archivo no existe, simplemente no se muestra el QR (se ve el número).
const QR_SRC = '/pago/yape-qr.jpeg'

const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 12 * 1024 * 1024

export interface PayLine {
  label: string
  amount: number
}

interface PaySettings {
  yape_number?: string | null
  yape_name?: string | null
  bank_name?: string | null
  bank_account?: string | null
  bank_cci?: string | null
}

interface Props {
  settings: PaySettings
  amount: number
  lines: PayLine[]
  concept: string
  hint: string
  file: File | null
  onFile: (f: File | null) => void
  note: string
  onNote: (v: string) => void
  notePlaceholder: string
  loading: boolean
  onSubmit: () => void
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

function CopyButton({ value, label = 'Copiar' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(value)
        if (!ok) return
        setCopied(true)
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 1800)
      }}
      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
        copied
          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 [.panel-dark_&]:border-emerald-500/40 [.panel-dark_&]:bg-emerald-950/50 [.panel-dark_&]:text-emerald-300'
          : 'border-slate-300 bg-white text-slate-900 hover:border-brand-500 hover:text-brand-700 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-white [.panel-dark_&]:hover:border-orange-500'
      }`}
      aria-live="polite"
    >
      {copied ? '¡Copiado!' : label}
    </button>
  )
}

function DataRow({ label, value, copy, strong }: { label: string; value: string; copy?: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 [.panel-dark_&]:text-slate-300">{label}</p>
        <p className={`break-words ${strong ? 'text-lg font-extrabold' : 'text-sm font-bold'} text-slate-950 [.panel-dark_&]:text-white`}>{value}</p>
      </div>
      {copy && <CopyButton value={copy} />}
    </div>
  )
}

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  const items = ['Tus datos', 'Paga', 'Sube tu captura']
  return (
    <ol className="flex items-center gap-2" aria-label="Progreso del pago">
      {items.map((t, i) => {
        const n = i + 1
        const done = n < step
        const active = n === step
        return (
          <li key={t} className="flex flex-1 items-center gap-2 last:flex-none">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                done
                  ? 'bg-emerald-500 text-white'
                  : active
                    ? 'bg-brand-600 text-white ring-4 ring-brand-500/20'
                    : 'bg-slate-200 text-slate-700 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-200'
              }`}
            >
              {done ? '✓' : n}
            </span>
            <span
              className={`hidden text-xs font-semibold sm:inline ${
                active ? 'text-slate-950 [.panel-dark_&]:text-white' : 'text-slate-700 [.panel-dark_&]:text-slate-300'
              }`}
            >
              {t}
            </span>
            {n < 3 && (
              <span
                className={`h-0.5 flex-1 rounded transition ${
                  done ? 'bg-emerald-400' : 'bg-slate-200 [.panel-dark_&]:bg-slate-800'
                }`}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default function PaymentCheckout({
  settings, amount, lines, hint, file, onFile, note, onNote, notePlaceholder, loading, onSubmit,
}: Props) {
  const hasYape = !!settings.yape_number
  const hasBank = !!settings.bank_account
  const [tab, setTab] = useState<'yape' | 'bank'>(hasYape ? 'yape' : 'bank')
  const [qrFailed, setQrFailed] = useState(false)
  const [yapeMode, setYapeMode] = useState<'qr' | 'number' | null>(null)
  const [qrOpen, setQrOpen] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [payerName, setPayerName] = useState('')
  const [payerPhone, setPayerPhone] = useState('')
  const [extraNote, setExtraNote] = useState('')
  const uploadRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    if (!qrOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setQrOpen(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [qrOpen])

  function pick(f: File | undefined | null) {
    setFileError(null)
    if (!f) return
    if (!OK_TYPES.includes(f.type)) return setFileError('Sube una imagen JPG, PNG o WEBP (una captura de pantalla).')
    if (f.size > MAX_BYTES) return setFileError('La imagen supera 12 MB. Sube una captura más liviana.')
    onFile(f)
  }

  // El panel recibe todo junto en la nota del pago: quién pagó, su número y un comentario opcional.
  useEffect(() => {
    const parts = [
      payerName.trim() && `Pagó: ${payerName.trim()}`,
      payerPhone.trim() && `Cel: ${payerPhone.trim()}`,
      extraNote.trim() && extraNote.trim(),
    ].filter(Boolean)
    onNote(parts.join(' · '))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payerName, payerPhone, extraNote])

  const phoneDigits = payerPhone.replace(/\D/g, '')
  const payerOk = payerName.trim().length >= 3 && phoneDigits.length >= 9

  function goUpload() {
    setQrOpen(false)
    setNudge(true)
    setTimeout(() => uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150)
  }

  function clearFile() {
    onFile(null)
    setFileError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const step: 1 | 2 | 3 = !payerOk ? 1 : file || nudge ? 3 : 2
  const amountText = amount.toFixed(2)
  const tabCls = (active: boolean) =>
    `flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      active
        ? 'bg-white text-brand-700 shadow-xs [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-orange-400'
        : 'text-slate-800 hover:text-slate-950 [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:text-white'
    }`

  return (
    <div className="mt-4 space-y-5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
      <Stepper step={step} />

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]">
        <div>
          <p className="text-sm font-bold text-slate-950 [.panel-dark_&]:text-white">Primero, tus datos</p>
          <p className="text-xs text-slate-700 [.panel-dark_&]:text-slate-300">Así identificamos tu pago cuando lo recibamos. Luego verás cómo pagar.</p>
        </div>
        <Field label="Nombre de quien va a yapear o transferir">
          <input
            type="text"
            value={payerName}
            maxLength={80}
            autoComplete="name"
            onChange={(e) => setPayerName(e.target.value)}
            placeholder="Ej: Pedro Ramírez"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#111827] [.panel-dark_&]:text-white"
          />
        </Field>
        <Field label="Celular desde el que vas a pagar">
          <input
            type="tel"
            inputMode="tel"
            value={payerPhone}
            maxLength={20}
            autoComplete="tel"
            onChange={(e) => setPayerPhone(e.target.value)}
            placeholder="Ej: 987 654 321"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#111827] [.panel-dark_&]:text-white"
          />
        </Field>
        {payerOk && <p className="text-xs font-semibold text-emerald-600 [.panel-dark_&]:text-emerald-400">✓ Datos listos</p>}
      </div>

      {!payerOk && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-6 text-center [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#111827]/60">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 [.panel-dark_&]:text-slate-300">Total a pagar</p>
          <p className="text-3xl font-extrabold text-brand-600 [.panel-dark_&]:text-orange-400">{money('S/', amount)}</p>
          <p className="mt-2 text-sm text-slate-950 [.panel-dark_&]:text-white">🔒 Completa tu nombre y celular para ver el QR y los datos de pago.</p>
        </div>
      )}

      {payerOk && (
        <>
      {/* Pantalla de cobro: el QR es el protagonista */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]">
        {hasYape && hasBank && (
          <div className="border-b border-slate-100 p-3 [.panel-dark_&]:border-slate-800">
            <div role="tablist" aria-label="Método de pago" className="flex gap-1 rounded-xl bg-slate-200/70 p-1 [.panel-dark_&]:bg-slate-900">
              <button type="button" role="tab" aria-selected={tab === 'yape'} className={tabCls(tab === 'yape')} onClick={() => setTab('yape')}>
                Yape / Plin
              </button>
              <button type="button" role="tab" aria-selected={tab === 'bank'} className={tabCls(tab === 'bank')} onClick={() => setTab('bank')}>
                Transferencia
              </button>
            </div>
          </div>
        )}

        <div className="px-4 pb-6 pt-5 text-center sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 [.panel-dark_&]:text-slate-300">Total a pagar</p>
          <div className="mt-1 flex items-center justify-center gap-3">
            <span className="text-4xl font-extrabold tracking-tight text-brand-600 sm:text-5xl [.panel-dark_&]:text-orange-400">
              {money('S/', amount)}
            </span>
            <CopyButton value={amountText} />
          </div>
          <p className="mt-1.5 text-xs text-slate-700 [.panel-dark_&]:text-slate-300">
            {lines.map((l) => `${l.label}: ${money('S/', l.amount)}`).join('  +  ')}
          </p>

          {tab === 'yape' && hasYape && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-slate-950 [.panel-dark_&]:text-white">¿Cómo quieres pagar?</p>
              <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
                {!qrFailed && (
                  <button
                    type="button"
                    onClick={() => { setYapeMode('qr'); setQrOpen(true); setNudge(true) }}
                    className={`rounded-xl border-2 px-3 py-4 text-sm font-bold transition ${
                      yapeMode === 'qr'
                        ? 'border-brand-500 bg-brand-50 text-brand-700 [.panel-dark_&]:bg-orange-500/10 [.panel-dark_&]:text-orange-300'
                        : 'border-slate-200 text-slate-900 hover:border-brand-500 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:text-white'
                    }`}
                  >
                    <span className="block text-2xl" aria-hidden="true">📱</span>
                    Pagar con QR
                    <span className="mt-0.5 block text-[11px] font-medium opacity-70">Yape o Plin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setYapeMode('number'); setNudge(true) }}
                  className={`rounded-xl border-2 px-3 py-4 text-sm font-bold transition ${qrFailed ? 'col-span-2' : ''} ${
                    yapeMode === 'number'
                      ? 'border-brand-500 bg-brand-50 text-brand-700 [.panel-dark_&]:bg-orange-500/10 [.panel-dark_&]:text-orange-300'
                      : 'border-slate-200 text-slate-900 hover:border-brand-500 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:text-white'
                  }`}
                >
                  <span className="block text-2xl" aria-hidden="true">🔢</span>
                  Pagar al número
                  <span className="mt-0.5 block text-[11px] font-medium opacity-70">Yape o Plin</span>
                </button>
              </div>

              {(yapeMode === 'number' || qrFailed) && (
                <div className="mt-4">
                  <div className="flex items-center justify-center gap-2.5">
                    <span className="text-xl font-extrabold tracking-wide text-slate-950 [.panel-dark_&]:text-white">{settings.yape_number}</span>
                    <CopyButton value={settings.yape_number!.replace(/\s/g, '')} />
                  </div>
                  {settings.yape_name && (
                    <p className="mt-1 text-xs text-slate-700 [.panel-dark_&]:text-slate-300">A nombre de {settings.yape_name}</p>
                  )}
                </div>
              )}
              {yapeMode === 'qr' && !qrFailed && (
                <button type="button" onClick={() => setQrOpen(true)} className="mt-3 text-xs font-semibold text-brand-700 hover:underline [.panel-dark_&]:text-orange-400">
                  Volver a abrir el QR
                </button>
              )}
            </div>
          )}

          {tab === 'bank' && hasBank && (
            <div className="mx-auto mt-5 max-w-sm space-y-2 text-left">
              <DataRow label={settings.bank_name || 'Cuenta bancaria'} value={settings.bank_account!} copy={settings.bank_account!.replace(/\s/g, '')} />
              {settings.bank_cci && <DataRow label="CCI" value={settings.bank_cci} copy={settings.bank_cci.replace(/\s/g, '')} />}
              {settings.yape_name && (
                <p className="px-1 text-center text-xs text-slate-700 [.panel-dark_&]:text-slate-300">Titular: {settings.yape_name}</p>
              )}
            </div>
          )}
        </div>

      </div>
      <p className="-mt-2 text-center text-xs text-slate-700 [.panel-dark_&]:text-slate-300">
        Paga el monto exacto. Después sube la captura de tu pago.
      </p>

      {/* Comprobante */}
      <div ref={uploadRef} className="space-y-2">
        <p className="text-sm font-semibold text-slate-950 [.panel-dark_&]:text-white">Cuando pagues, sube la captura *</p>
        {nudge && !file && (
          <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 [.panel-dark_&]:border-amber-500/40 [.panel-dark_&]:bg-amber-950/40 [.panel-dark_&]:text-amber-200">
            ⚠️ Falta un paso: tu pago NO queda registrado hasta que subas la captura y presiones "Enviar comprobante".
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {file && preview ? (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50/60 p-3 [.panel-dark_&]:border-emerald-500/40 [.panel-dark_&]:bg-emerald-950/30">
            <img src={preview} alt="Vista previa del comprobante" className="h-20 w-16 shrink-0 rounded-lg border border-slate-200 object-cover [.panel-dark_&]:border-slate-700" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 [.panel-dark_&]:text-white">{file.name}</p>
              <p className="text-xs text-slate-700 [.panel-dark_&]:text-slate-300">{(file.size / 1024).toFixed(0)} KB · listo para enviar</p>
              <div className="mt-1.5 flex gap-3 text-xs font-semibold">
                <button type="button" onClick={() => inputRef.current?.click()} className="text-brand-700 hover:underline [.panel-dark_&]:text-orange-400">Cambiar</button>
                <button type="button" onClick={clearFile} className="text-slate-700 hover:underline [.panel-dark_&]:text-slate-300">Quitar</button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]) }}
            className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-7 text-center transition ${
              dragging
                ? 'border-brand-500 bg-brand-50 [.panel-dark_&]:bg-orange-500/10'
                : 'border-slate-300 bg-white hover:border-brand-500 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-[#111827] [.panel-dark_&]:hover:border-orange-500'
            }`}
          >
            <span className="text-2xl" aria-hidden="true">📸</span>
            <span className="text-sm font-semibold text-slate-950 [.panel-dark_&]:text-white">Toca para elegir tu captura o arrástrala aquí</span>
            <span className="text-xs text-slate-700 [.panel-dark_&]:text-slate-300">JPG, PNG o WEBP</span>
          </button>
        )}
        {fileError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 [.panel-dark_&]:bg-rose-950/50 [.panel-dark_&]:text-rose-200">{fileError}</p>
        )}
      </div>

      <div>
        <Field label="Nota adicional (opcional)">
          <Textarea value={extraNote} maxLength={200} rows={2} onChange={(e) => setExtraNote(e.target.value)} placeholder={notePlaceholder} />
        </Field>
      </div>

      <div className="space-y-2">
        <Button className="w-full justify-center py-3 text-sm font-bold" loading={loading} disabled={!file || !payerOk} onClick={onSubmit}>
          Enviar comprobante · {money('S/', amount)}
        </Button>
        <p className="text-center text-xs text-slate-700 [.panel-dark_&]:text-slate-300">
          {!file ? 'Cuando hayas pagado, sube tu captura para enviar el comprobante.' : hint}
        </p>
      </div>
        </>
      )}

      {qrOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="QR para pagar"
        >
          <div
            className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-slate-700 bg-[#111827] p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white">Escanea con Yape o Plin</p>
              <button type="button" onClick={() => setQrOpen(false)} aria-label="Cerrar" className="rounded-lg px-2 py-1 text-lg leading-none text-slate-300 hover:bg-slate-800 hover:text-white">✕</button>
            </div>

            <div className="mx-auto mt-4 w-fit overflow-hidden rounded-2xl bg-white shadow-lg">
              <img
                src={QR_SRC}
                alt="Código QR para pagar con Yape o Plin"
                onError={() => { setQrFailed(true); setQrOpen(false) }}
                className="block h-auto max-h-[52vh] w-64 max-w-full object-contain"
              />
            </div>

            {settings.yape_name && (
              <p className="mt-3 text-sm text-slate-100">A nombre de <span className="font-bold text-white">{settings.yape_name}</span></p>
            )}

            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="text-2xl font-extrabold text-orange-400">{money('S/', amount)}</span>
              <CopyButton value={amountText} />
            </div>

            <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-200">
              ⚠️ Después de pagar, sube la captura. Sin ella tu pago no se registra.
            </p>
            <Button className="mt-3 w-full justify-center py-3 text-sm font-bold" onClick={goUpload}>
              Ya pagué, subir captura
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}