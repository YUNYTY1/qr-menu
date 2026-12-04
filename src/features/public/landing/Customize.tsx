import { useState } from 'react'

// Agrega aquí tus imágenes en public/landing/ (carta-1.png, carta-2.png, ...)
const PHONES = [
  { src: '/landing/carta-1.png', alt: 'Cevichería Underty' },
  { src: '/landing/carta-2.png', alt: 'Parrilla y Platos de Fondo' },
  { src: '/landing/carta-3.png', alt: 'Minimarket' },
  { src: '/landing/carta-4.png', alt: 'Negocio 4' },
  { src: '/landing/carta-5.png', alt: 'Negocio 5' },
  { src: '/landing/carta-6.png', alt: 'Negocio 6' },
  { src: '/landing/carta-7.png', alt: 'Negocio 7' },
  { src: '/landing/carta-8.png', alt: 'Negocio 8' },
  { src: '/landing/carta-9.png', alt: 'Negocio 9' },
  { src: '/landing/carta-10.png', alt: 'Negocio 10' },
  { src: '/landing/carta-11.png', alt: 'Negocio 11' },
  { src: '/landing/carta-12.png', alt: 'Negocio 12' },
  { src: '/landing/carta-13.png', alt: 'Negocio 13' },
  { src: '/landing/carta-14.png', alt: 'Negocio 14' },
  { src: '/landing/carta-15.png', alt: 'Negocio 15' },
  { src: '/landing/carta-16.png', alt: 'Negocio 16' },
]

function PhoneSlot({ src, alt }: { src: string; alt: string }) {
  const [ok, setOk] = useState(true)
  return ok ? (
    <img src={src} alt={alt} loading="lazy" onError={() => setOk(false)} className="h-full w-full object-contain drop-shadow-2xl" />
  ) : (
    <div className="flex h-full w-full items-center justify-center rounded-[2rem] border-2 border-dashed border-accent/40 p-4 text-center text-xs text-gray-600">
      Pon tu imagen en
      <br />
      public{src}
    </div>
  )
}

export function Customize() {
  const [active, setActive] = useState<number | null>(null)
  const items = [...PHONES, ...PHONES]

  return (
    <section className="overflow-hidden bg-cream py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 lg:max-w-7xl">
        <p className="text-sm font-bold uppercase tracking-wider text-accent">Personaliza tu catálogo</p>
        <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight text-gray-900 sm:text-[2.6rem]">
          Cada negocio, con su propia identidad.
        </h2>
        <p className="mt-4 max-w-md text-lg text-gray-600">
          Tu logo, tus colores y tus fotos. Pasa el cursor por cada carta y mira cómo cambia.
        </p>
      </div>

      <div className="group relative mt-10 overflow-hidden pb-10 pt-6 md:mt-14">
        {/* Difuminado en los bordes para que el carrusel entre y salga suave */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-cream to-transparent sm:w-28" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-cream to-transparent sm:w-28" aria-hidden="true" />

        <div className="flex w-max animate-[marquee-left_36s_linear_infinite] items-end gap-6 px-4 motion-reduce:animate-none group-hover:[animation-play-state:paused] lg:gap-10">
          {items.map((p, idx) => {
            const realIndex = idx % PHONES.length
            const isHovered = active === idx

            return (
              <button
                key={`${p.src}-${idx}`}
                type="button"
                aria-label={`Ver ${p.alt}`}
                onMouseEnter={() => setActive(idx)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(idx)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(idx)}
                className="shrink-0 text-left outline-none"
              >
                <div
                  className={`h-[420px] w-[218px] transition-all duration-300 lg:h-[560px] lg:w-[290px] ${
                    isHovered ? '-translate-y-3 scale-105' : active !== null ? 'opacity-80' : ''
                  }`}
                >
                  <PhoneSlot src={p.src} alt={`${p.alt} #${realIndex + 1}`} />
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <style>{`
        @keyframes marquee-left {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  )
}
