import { useState } from 'react'
import { Link } from 'react-router-dom'
import { I } from './shared'

export const FAQ = [
  [
    '¿Necesito saber de tecnología?',
    'No. Subes la foto de tu carta y la inteligencia artificial arma tus categorías y productos. Tú solo revisas y corriges.',
  ],
  [
    '¿Cómo reciben los pedidos mis clientes?',
    'Escanean el QR, eligen sus platos y se abre WhatsApp con el pedido listo hacia tu número. Tú lo recibes como cualquier mensaje.',
  ],
  [
    '¿Cobran comisión por mis ventas?',
    'No. Solo pagas tu plan mensual. Los pedidos y el cobro a tus clientes son directamente entre tú y ellos.',
  ],
  [
    '¿Qué pasa si no pago un mes?',
    'Tu carta deja de mostrarse al público, pero tus datos no se borran y puedes seguir entrando a tu panel. Al renovar, todo vuelve a la normalidad.',
  ],
  [
    '¿Cómo pago?',
    'Con Yape, Plin o transferencia: subes la captura de tu pago desde tu panel y tu plan se activa apenas lo confirmamos.',
  ],
  [
    '¿Puedo cambiar de plan?',
    'Sí. Puedes mejorar a un plan superior pagando solo la diferencia de precio.',
  ],
]

export function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="mx-auto max-w-3xl px-4">
      <p className="text-center text-sm font-bold uppercase tracking-wider text-accent">Resolvemos tus dudas</p>
      <h2 className="mt-2 text-center font-display text-3xl font-bold tracking-tight text-gray-900 sm:text-[2.6rem]">
        Preguntas frecuentes
      </h2>
      <div className="mt-10 rounded-3xl border border-gray-200/80 bg-white px-5 shadow-sm sm:px-7">
        {FAQ.map(([q, a], i) => {
          const isOpen = open === i
          return (
            <div key={q} className="border-b border-gray-100 last:border-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 py-5 text-left font-bold text-gray-900 transition-colors hover:text-accent"
              >
                {q}
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                    isOpen ? 'rotate-180 bg-accent text-white' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  <I n="chevron" className="h-4 w-4" />
                </span>
              </button>
              <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                  <p className="pb-5 text-[15px] leading-relaxed text-gray-600">{a}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Cta({ trial }: { trial: number }) {
  return (
    <div className="mx-auto mt-16 max-w-5xl px-4 sm:mt-24">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-accent to-orange-600 px-6 py-14 text-center text-white sm:py-20">
        <span className="absolute -left-16 -top-16 h-72 w-72 rounded-full bg-white/15" />
        <span className="absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-black/15" />
        <div className="relative">
          <h2 className="mx-auto max-w-xl font-display text-3xl font-bold leading-tight sm:text-5xl">
            Tu restaurante merece una carta digital a su altura.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-lg">
            Empieza hoy a digitalizar tu negocio y recibe pedidos directamente por WhatsApp.
          </p>
          <Link
            to="/registro"
            className="mt-8 inline-block rounded-full bg-gray-900 px-8 py-4 font-bold shadow-xl transition hover:-translate-y-0.5 hover:bg-black"
          >
            Crear mi carta gratis
          </Link>
          <p className="mt-4 text-xs font-semibold">{trial > 0 ? `${trial} días gratis · ` : ''}Sin tarjeta de crédito</p>
        </div>
      </div>
    </div>
  )
}