import { useState, type ReactNode } from 'react'
import { I, QrArt, Reveal, useReveal } from './shared'

/* ───────────── Piezas de diseño de la sección ───────────── */

// Íconos extra (los de shared no incluyen estos)
function Ico({ d, className = 'h-5 w-5' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {d.split(' M').map((p, i) => (
        <path key={i} d={(i ? 'M' : '') + p} />
      ))}
    </svg>
  )
}
const PATH_STORE = 'M3 9l1.5-5h15L21 9 M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3 M5 12v8h14v-8 M10 20v-4h4v4'
const PATH_PIN = 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'
const PATH_DEVICES = 'M3 5h14v10H3z M7 19h6 M10 15v4 M19 9h2v10h-2z'

const CARD =
  'relative flex h-full flex-col overflow-hidden rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-orange-900/[0.06] sm:p-7'
const CHIP = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-accent'
const H3 = 'text-xl font-extrabold tracking-tight text-gray-900'
const P = 'mt-1.5 text-[15px] leading-relaxed text-gray-600'

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500">{children}</span>
  )
}

/* ───────────── Maquetas de cada función ───────────── */

/** Chat de WhatsApp con el pedido ya formateado (mismos íconos que recibe el restaurante) */
function WhatsAppChat({ shown }: { shown: boolean }) {
  const show = (delay: number) => ({
    transitionDelay: `${delay}ms`,
    opacity: shown ? 1 : 0,
    transform: shown ? 'translateY(0)' : 'translateY(10px)',
  })
  return (
    <div className="w-full max-w-[330px] overflow-hidden rounded-2xl bg-[#0b141a] shadow-2xl ring-1 ring-white/10">
      <div className="flex items-center gap-3 bg-[#1f2c34] px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">M</span>
        <div className="leading-tight">
          <p className="text-sm font-bold text-white">Mar Azul · Pedidos</p>
          <p className="text-[11px] text-emerald-400">en línea</p>
        </div>
      </div>

      <div className="space-y-2.5 bg-[linear-gradient(180deg,#0b141a,#0f1a20)] p-3.5">
        <div style={show(250)} className="ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-[#005c4b] px-3 py-2.5 text-[12px] leading-relaxed text-white shadow transition-all duration-500">
          <p className="font-bold">🔔 NUEVO PEDIDO</p>
          <p className="mt-1">🛒 1 x Ceviche clásico — S/ 32.00</p>
          <p>🛒 2 x Chicha morada — S/ 16.00</p>
          <p className="mt-1 font-bold">💰 Total: S/ 48.00</p>
          <p className="mt-1">🛵 Delivery · 📍 Ubicación enviada</p>
          <p>💳 Pago: Yape</p>
          <p>🧾 Boleta: TuCartaPe.Boleta</p>
          <p className="mt-1 text-right text-[10px] text-white/60">8:42 p. m. ✓✓</p>
        </div>
        <div style={show(900)} className="max-w-[80%] rounded-xl rounded-tl-sm bg-[#1f2c34] px-3 py-2 text-[12px] text-white shadow transition-all duration-500">
          ¡Recibido! Ya lo preparamos 🙌
        </div>
      </div>
    </div>
  )
}

/** Cartel A4 con QR (dos hojas superpuestas) */
function PosterMock() {
  return (
    <div className="mt-auto pt-5">
      <div className="relative mx-auto h-[205px] w-full max-w-[300px]">
        <div className="absolute left-[14%] top-4 h-[185px] w-[150px] -rotate-6 rounded-lg bg-orange-100 shadow-md" aria-hidden="true" />
        <div className="absolute left-1/2 top-0 w-[158px] -translate-x-1/2 rotate-3 rounded-lg bg-white p-3 text-center shadow-xl ring-1 ring-black/5 transition-transform duration-500 group-hover:rotate-0">
          <p className="text-[9px] font-extrabold uppercase tracking-widest text-accent">Nuestra carta</p>
          <p className="mt-0.5 font-display text-sm font-bold leading-tight text-gray-900">Escanea y pide desde tu celular</p>
          <QrArt className="mx-auto mt-2 h-24 w-24 text-gray-900" />
          <p className="mt-1.5 text-[8px] font-semibold text-gray-500">Pedidos por WhatsApp</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2 text-[11px] font-bold">
        <span className="rounded-full bg-gray-900 px-3 py-1.5 text-white shadow-md">Descargar PNG</span>
        <span className="rounded-full bg-accent px-3 py-1.5 text-white shadow-md">Cartel A4</span>
      </div>
    </div>
  )
}

const BRANDS: [string, string][] = [
  ['#f25c26', 'Naranja'],
  ['#111827', 'Negro'],
  ['#16a34a', 'Verde'],
  ['#7c3aed', 'Morado'],
  ['#0ea5e9', 'Celeste'],
]

/** Interactivo: al elegir un color cambia la carta de ejemplo */
function BrandMock() {
  const [i, setI] = useState(0)
  const color = BRANDS[i][0]
  return (
    <div className="mt-auto pt-5">
      <div className="rounded-2xl bg-gray-100 p-4">
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
          <div className="flex items-center gap-2 px-3 py-2.5 text-white transition-colors duration-300" style={{ background: color }}>
            <span className="h-6 w-6 rounded-full bg-white/30" />
            <span className="text-xs font-bold">Tu restaurante</span>
          </div>
          <div className="space-y-2 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-gray-800">Ceviche clásico</span>
              <span className="font-bold transition-colors duration-300" style={{ color }}>S/ 32.00</span>
            </div>
            <div className="rounded-lg py-2 text-center text-xs font-bold text-white transition-colors duration-300" style={{ background: color }}>
              Pedir por WhatsApp
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2" role="group" aria-label="Elegir color de la marca">
          {BRANDS.map(([c, name], idx) => (
            <button
              key={c}
              type="button"
              aria-label={name}
              aria-pressed={i === idx}
              onClick={() => setI(idx)}
              className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-gray-100 transition hover:scale-110 ${i === idx ? 'ring-gray-900' : 'ring-transparent'}`}
              style={{ background: c }}
            />
          ))}
          <span className="ml-auto text-[11px] font-semibold text-gray-500 max-[380px]:hidden">Pruébalo</span>
        </div>
      </div>
    </div>
  )
}

/** Interactivo: interruptores para marcar "agotado" */
function StockMock() {
  const [stock, setStock] = useState<Record<string, boolean>>({ Ceviche: true, Anticucho: false, 'Chicha morada': true })
  const prices: Record<string, string> = { Ceviche: 'S/ 32', Anticucho: 'S/ 20', 'Chicha morada': 'S/ 8' }
  return (
    <div className="mt-auto pt-5">
      <ul className="space-y-2 rounded-2xl bg-gray-100 p-3">
        {Object.keys(stock).map((name) => {
          const on = stock[name]
          return (
            <li key={name} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-bold transition ${on ? 'text-gray-900' : 'text-gray-400 line-through'}`}>{name}</p>
                <p className="text-xs text-gray-500">{on ? prices[name] : 'Agotado'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${name}: ${on ? 'disponible' : 'agotado'}`}
                onClick={() => setStock((s) => ({ ...s, [name]: !s[name] }))}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${on ? 'bg-accent' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${on ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function PromoMock() {
  return (
    <div className="mt-auto pt-5">
      <div className="rounded-2xl bg-gray-100 p-4">
        <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm ring-1 ring-black/5">
          <span className="absolute -right-8 top-3 rotate-45 bg-accent px-9 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">Promo</span>
          <p className="text-[10px] font-bold uppercase tracking-wider text-accent">Destacado</p>
          <p className="mt-0.5 text-sm font-bold text-gray-900">Combo familiar</p>
          <p className="text-xs text-gray-500">Pollo a la brasa + papas + ensalada</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-accent">S/ 59</span>
            <span className="text-xs font-semibold text-gray-400 line-through">S/ 70</span>
          </p>
        </div>
        <p className="mt-3 text-center text-[11px] font-semibold text-gray-500">Resaltado en tu carta</p>
      </div>
    </div>
  )
}

function AiMock({ shown }: { shown: boolean }) {
  const lines: [string, string][] = [
    ['Ceviche clásico', 'S/ 32'],
    ['Pollo a la brasa', 'S/ 18'],
    ['Lomo a la parrilla', 'S/ 38'],
  ]
  return (
    <div className="mt-auto pt-5">
      <div className="flex items-center gap-3 rounded-2xl bg-gray-100 p-4">
        <div className="flex shrink-0 flex-col items-center gap-1 rounded-xl bg-white px-3 py-3 text-center shadow-sm">
          <I n="file" className="h-6 w-6 text-gray-500" />
          <span className="text-[10px] font-bold text-gray-700">carta.pdf</span>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-md shadow-accent/30">
          <I n="sparkle" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          {lines.map(([n, p], i) => (
            <div
              key={n}
              style={{ transitionDelay: `${300 + i * 200}ms` }}
              className={`flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px] shadow-sm transition-all duration-500 ${shown ? 'translate-x-0 opacity-100' : 'translate-x-3 opacity-0'}`}
            >
              <span className="truncate font-semibold text-gray-800">{n}</span>
              <span className="ml-2 font-bold text-accent">{p}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-accent">
        <I n="check" className="h-3.5 w-3.5" /> 12 productos detectados
      </p>
    </div>
  )
}

function StatsMock({ shown }: { shown: boolean }) {
  const rows: [string, number][] = [
    ['Ceviche clásico', 92],
    ['Pollo a la brasa', 74],
    ['Lomo a la parrilla', 58],
    ['Chicha morada', 36],
  ]
  return (
    <div className="mt-auto pt-5">
      <div className="rounded-2xl bg-gray-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Productos más vistos</p>
          <Tag>Ejemplo</Tag>
        </div>
        <ul className="space-y-3">
          {rows.map(([name, v], i) => (
            <li key={name}>
              <div className="mb-1 flex justify-between text-xs font-semibold text-gray-700">
                <span>{name}</span>
                <span className="text-gray-400">{i + 1}.º</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-accent to-orange-400 transition-transform duration-1000 ease-out"
                  style={{ width: `${v}%`, transform: shown ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: `${i * 150}ms` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Tarjetas pequeñas de apoyo */
function Mini({ icon, title, text, chips }: { icon: ReactNode; title: string; text: string; chips: string[] }) {
  return (
    <div className={CARD}>
      <span className={CHIP}>{icon}</span>
      <h3 className={`${H3} mt-4`}>{title}</h3>
      <p className={P}>{text}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {chips.map((c) => (
          <span key={c} className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700">
            {c}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ───────────── Sección ───────────── */

export function Features() {
  const [ref, shown] = useReveal<HTMLDivElement>()

  return (
    <section id="funcionalidades" className="scroll-mt-20 bg-cream py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid items-end gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-accent">Funcionalidades</p>
            <h2 className="mt-2 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight text-gray-900 sm:text-[2.6rem]">
              Todo lo que necesita tu carta, en un solo lugar.
            </h2>
          </div>
          <p className="max-w-md text-lg leading-relaxed text-gray-600 lg:justify-self-end">
            Herramientas pensadas para negocios que reciben pedidos por WhatsApp, sin comisiones y sin instalar nada.
          </p>
        </div>

        <div ref={ref} className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-12">
          {/* Pedidos por WhatsApp (destacado) */}
          <Reveal className="md:col-span-2 lg:col-span-7">
            <div className="relative flex h-full flex-col gap-8 overflow-hidden rounded-3xl bg-gray-900 p-6 text-white shadow-sm sm:p-8 md:flex-row md:items-center">
              <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-accent/20 blur-3xl" aria-hidden="true" />
              <div className="relative flex-1">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white"><I n="chat" /></span>
                <h3 className="mt-4 text-2xl font-extrabold tracking-tight">Pedidos directos por WhatsApp</h3>
                <p className="mt-2 leading-relaxed text-gray-300">
                  El cliente arma su pedido y te lo envía con un toque, ya ordenado: productos, total, forma de pago y ubicación. Sin comisiones por venta.
                </p>
                <ul className="mt-5 space-y-2 text-sm font-medium text-gray-200">
                  {['Mensaje claro, sin errores de digitación', 'Delivery o recojo en tienda', 'Llega a tu número de siempre','se puede vizualizar en la seccion pedidos'].map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/20 text-accent"><I n="check" className="h-3 w-3" /></span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="relative flex justify-center md:justify-end">
                <WhatsAppChat shown={shown} />
              </div>
            </div>
          </Reveal>

          {/* QR */}
          <Reveal delay={100} className="lg:col-span-5">
            <div className={`${CARD} group`}>
              <span className={CHIP}><I n="qr" /></span>
              <h3 className={`${H3} mt-4`}>Código QR listo para imprimir</h3>
              <p className={P}>Descarga o comparte tu QR y colocalo en el cartel A4, en mesas y mostrador. Tus clientes lo escanean y piden.</p>
              <PosterMock />
            </div>
          </Reveal>

          {/* Marca */}
          <Reveal delay={0} className="lg:col-span-4">
            <div className={CARD}>
              <span className={CHIP}><I n="palette" /></span>
              <h3 className={`${H3} mt-4`}>Con tu marca</h3>
              <p className={P}>Tu logo, tus colores y tus fotos. Tu carta se ve como tu negocio.</p>
              <BrandMock />
            </div>
          </Reveal>

          {/* Productos */}
          <Reveal delay={100} className="lg:col-span-4">
            <div className={CARD}>
              <span className={CHIP}><I n="list" /></span>
              <h3 className={`${H3} mt-4`}>Categorías y productos</h3>
              <p className={P}>Cambia precios o marca “agotado” en segundos.</p>
              <StockMock />
            </div>
          </Reveal>

          {/* Promociones */}
          <Reveal delay={200} className="lg:col-span-4">
            <div className={CARD}>
              <span className={CHIP}><I n="tag" /></span>
              <h3 className={`${H3} mt-4`}>Promociones y destacados</h3>
              <p className={P}>Resalta tus mejores productos del día con etiquetas de promoción.</p>
              <PromoMock />
            </div>
          </Reveal>

          {/* IA */}
          <Reveal className="md:col-span-2 lg:col-span-5">
            <div className={CARD}>
              <span className={CHIP}><I n="sparkle" /></span>
              <h3 className={`${H3} mt-4`}>Importación de cartas con IA</h3>
              <p className={P}>Sube una foto o PDF y la inteligencia artificial arma tu carta. Tú solo revisas.</p>
              <AiMock shown={shown} />
            </div>
          </Reveal>

          {/* Estadísticas */}
          <Reveal delay={100} className="md:col-span-2 lg:col-span-7">
            <div className={CARD}>
              <span className={CHIP}><I n="chart" /></span>
              <h3 className={`${H3} mt-4`}>Estadísticas</h3>
              <p className={P}>Mira qué productos llaman más la atención y decide qué destacar.</p>
              <StatsMock shown={shown} />
            </div>
          </Reveal>

          {/* Apoyo */}
          <Reveal className="lg:col-span-4">
            <Mini
              icon={<Ico d={PATH_STORE} />}
              title="Varias sucursales"
              text="Cada local con su dirección y horario, en una sola cuenta. Disponible en el plan Profesional."
              chips={['Sucursal Centro', 'Sucursal Norte']}
            />
          </Reveal>
          <Reveal delay={100} className="lg:col-span-4">
            <Mini
              icon={<Ico d={PATH_PIN} />}
              title="Delivery y recojo"
              text="Tus clientes eligen cómo recibir su pedido y comparten su ubicación con un toque."
              chips={['🛵 Delivery', '🛍️ Recojo', '📍 Ubicación']}
            />
          </Reveal>
          <Reveal delay={200} className="md:col-span-2 lg:col-span-4">
            <Mini
              icon={<Ico d={PATH_DEVICES} />}
              title="Desde cualquier dispositivo"
              text="Administra tu carta desde el celular o la computadora, con tu misma cuenta."
              chips={['Celular', 'Tablet', 'Computadora']}
            />
          </Reveal>
        </div>

        <div className="mt-10 text-center">
          <a href="#planes" className="inline-flex items-center gap-2 text-sm font-bold text-accent transition hover:gap-3">
            Ver planes y precios <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  )
}