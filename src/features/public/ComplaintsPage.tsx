import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'

// ✏️ Datos del proveedor que se muestran en la hoja. Completa el RUC cuando lo tengas.
const RAZON_SOCIAL = 'Matías Huamani (UNDERTY)'
const NOMBRE_COMERCIAL = 'TuCartaPe'
const RUC = '' // ← escribe aquí tu RUC cuando lo tengas
const DOMICILIO = 'Lima, Perú' // ← pon aquí la dirección registrada en SUNAT
const CORREO = 'grupounderty@gmail.com'

type Kind = 'reclamo' | 'queja'
type DocType = 'DNI' | 'CE' | 'Pasaporte' | 'RUC'
type GoodType = 'producto' | 'servicio'

interface Sent {
  number: number
  created_at: string
  data: Record<string, string>
}

const input =
  'mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-600 focus:outline-none'
const area =
  'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-600 focus:outline-none'
const label = 'block text-sm font-semibold text-slate-800'

function formatNumber(n: number, iso: string) {
  return `${String(n).padStart(6, '0')}-${new Date(iso).getFullYear()}`
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(iso))
}

export default function ComplaintsPage() {
  const [kind, setKind] = useState<Kind>('reclamo')
  const [name, setName] = useState('')
  const [docType, setDocType] = useState<DocType>('DNI')
  const [docNumber, setDocNumber] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [isMinor, setIsMinor] = useState(false)
  const [guardian, setGuardian] = useState('')
  const [goodType, setGoodType] = useState<GoodType>('servicio')
  const [amount, setAmount] = useState('')
  const [goodDescription, setGoodDescription] = useState('')
  const [detail, setDetail] = useState('')
  const [request, setRequest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (name.trim().length < 3) return setError('Escribe tu nombre completo.')
    if (docNumber.trim().length < 5) return setError('Ingresa un número de documento válido.')
    if (address.trim().length < 5) return setError('Escribe tu domicilio.')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Ingresa un correo válido.')
    if (isMinor && guardian.trim().length < 3) {
      return setError('Si eres menor de edad, escribe el nombre de tu padre, madre o tutor.')
    }
    if (goodDescription.trim().length < 3) return setError('Describe el producto o servicio.')
    if (detail.trim().length < 10) return setError('Cuéntanos con más detalle qué ocurrió.')
    if (request.trim().length < 5) return setError('Indica qué solicitas.')
    const amountNumber = amount.trim() === '' ? null : Number(amount.replace(',', '.'))
    if (amountNumber !== null && (Number.isNaN(amountNumber) || amountNumber < 0)) {
      return setError('El monto reclamado no es válido.')
    }

    setBusy(true)
    try {
      const { data, error: rpcError } = await supabase.rpc('submit_complaint', {
        p_kind: kind,
        p_name: name,
        p_doc_type: docType,
        p_doc_number: docNumber,
        p_address: address,
        p_phone: phone,
        p_email: email,
        p_is_minor: isMinor,
        p_guardian: isMinor ? guardian : null,
        p_good_type: goodType,
        p_amount: amountNumber,
        p_good_description: goodDescription,
        p_detail: detail,
        p_request: request,
      })
      if (rpcError) throw rpcError
      const res = data as { number: number; created_at: string }
      setSent({
        number: res.number,
        created_at: res.created_at,
        data: {
          'Tipo': kind === 'reclamo' ? 'Reclamo' : 'Queja',
          'Consumidor': name.trim(),
          'Documento': `${docType} ${docNumber.trim()}`,
          'Domicilio': address.trim(),
          'Teléfono': phone.trim() || '—',
          'Correo': email.trim().toLowerCase(),
          ...(isMinor ? { 'Padre, madre o tutor': guardian.trim() } : {}),
          'Bien contratado': goodType === 'servicio' ? 'Servicio' : 'Producto',
          'Monto reclamado': amountNumber === null ? '—' : `S/ ${amountNumber.toFixed(2)}`,
          'Descripción': goodDescription.trim(),
          'Detalle': detail.trim(),
          'Pedido del consumidor': request.trim(),
        },
      })
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  const provider = (
    <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
      <p className="font-semibold text-slate-900">Datos del proveedor</p>
      <p>{RAZON_SOCIAL} · {NOMBRE_COMERCIAL}</p>
      {RUC && <p>RUC: {RUC}</p>}
      <p>{DOMICILIO}</p>
    </div>
  )

  if (sent) {
    return (
      <main className="min-h-screen bg-white px-5 py-10 text-slate-800">
        <div className="mx-auto max-w-2xl">
          <div className="print:hidden">
            <Link to="/" className="text-sm font-medium text-orange-700 hover:underline">
              ← Volver al inicio
            </Link>
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              Recibimos tu {sent.data['Tipo'].toLowerCase()}. Te responderemos al correo{' '}
              <strong>{sent.data['Correo']}</strong> en un plazo máximo de 15 días hábiles. Guarda o imprime esta hoja como constancia.
            </p>
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">Hoja de Reclamación</h1>
          <p className="mt-1 text-sm text-slate-600">
            N.° {formatNumber(sent.number, sent.created_at)} · {formatDate(sent.created_at)}
          </p>
          <div className="mt-4">{provider}</div>

          <dl className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm">
            {Object.entries(sent.data).map(([k, v]) => (
              <div key={k} className="grid gap-1 p-3 sm:grid-cols-[11rem_1fr]">
                <dt className="font-semibold text-slate-800">{k}</dt>
                <dd className="whitespace-pre-wrap break-words">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-xs text-slate-500">
            La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el Indecopi.
          </p>

          <button
            type="button"
            onClick={() => window.print()}
            className="mt-6 h-11 rounded-xl bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 print:hidden"
          >
            Imprimir o guardar como PDF
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-white px-5 py-10 text-slate-800">
      <div className="mx-auto max-w-2xl">
        <Link to="/" className="text-sm font-medium text-orange-700 hover:underline">
          ← Volver al inicio
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold text-slate-900">Libro de Reclamaciones</h1>
        <p className="mt-1 text-sm text-slate-500">Hoja de Reclamación virtual · TuCartaPe</p>

        <div className="mt-6">{provider}</div>

        <form onSubmit={submit} className="mt-8 space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">1. Tu identificación</h2>
            <div>
              <label htmlFor="c-name" className={label}>Nombre completo</label>
              <input id="c-name" className={input} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
              <div>
                <label htmlFor="c-doctype" className={label}>Documento</label>
                <select id="c-doctype" className={input} value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
                  <option>DNI</option>
                  <option>CE</option>
                  <option>Pasaporte</option>
                  <option>RUC</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-doc" className={label}>Número</label>
                <input id="c-doc" className={input} value={docNumber} maxLength={20} onChange={(e) => setDocNumber(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="c-address" className={label}>Domicilio</label>
              <input id="c-address" className={input} value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-phone" className={label}>Teléfono (opcional)</label>
                <input id="c-phone" className={input} value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label htmlFor="c-email" className={label}>Correo electrónico</label>
                <input id="c-email" type="email" className={input} value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-orange-600" checked={isMinor} onChange={(e) => setIsMinor(e.target.checked)} />
              <span>Soy menor de edad</span>
            </label>
            {isMinor && (
              <div>
                <label htmlFor="c-guardian" className={label}>Nombre de tu padre, madre o tutor</label>
                <input id="c-guardian" className={input} value={guardian} maxLength={120} onChange={(e) => setGuardian(e.target.value)} />
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">2. Bien contratado</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-goodtype" className={label}>Tipo</label>
                <select id="c-goodtype" className={input} value={goodType} onChange={(e) => setGoodType(e.target.value as GoodType)}>
                  <option value="servicio">Servicio</option>
                  <option value="producto">Producto</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-amount" className={label}>Monto reclamado en S/ (opcional)</label>
                <input id="c-amount" className={input} value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="c-gooddesc" className={label}>Descripción</label>
              <input id="c-gooddesc" className={input} value={goodDescription} maxLength={300} placeholder="Ej. Plan Profesional, mes de diciembre" onChange={(e) => setGoodDescription(e.target.value)} />
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">3. Detalle de tu reclamo o queja</h2>
            <fieldset className="space-y-2 text-sm">
              <label className="flex items-start gap-2.5">
                <input type="radio" name="kind" className="mt-0.5 h-4 w-4 accent-orange-600" checked={kind === 'reclamo'} onChange={() => setKind('reclamo')} />
                <span><strong>Reclamo:</strong> disconformidad con el producto o servicio.</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input type="radio" name="kind" className="mt-0.5 h-4 w-4 accent-orange-600" checked={kind === 'queja'} onChange={() => setKind('queja')} />
                <span><strong>Queja:</strong> malestar con la atención recibida, sin relación con el servicio en sí.</span>
              </label>
            </fieldset>
            <div>
              <label htmlFor="c-detail" className={label}>Detalle</label>
              <textarea id="c-detail" rows={5} className={area} value={detail} maxLength={2000} onChange={(e) => setDetail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="c-request" className={label}>Pedido del consumidor</label>
              <textarea id="c-request" rows={3} className={area} value={request} maxLength={1000} onChange={(e) => setRequest(e.target.value)} />
            </div>
          </section>

          <p className="text-xs leading-relaxed text-slate-500">
            Los datos que ingreses se usan solo para atender tu reclamo, como explica la{' '}
            <Link to="/privacidad" className="font-medium text-orange-700 hover:underline">Política de privacidad</Link>.
            El proveedor debe responder en un plazo máximo de 15 días hábiles. La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el Indecopi.
          </p>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-xl bg-orange-600 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-60"
          >
            {busy ? 'Enviando…' : 'Enviar'}
          </button>
          <p className="text-center text-xs text-slate-500">
            ¿Problemas con el formulario? Escribe a {CORREO}.
          </p>
        </form>
      </div>
    </main>
  )
}