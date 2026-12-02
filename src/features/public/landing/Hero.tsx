import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { I, Reveal, QrArt } from './shared'

type CarouselSlide =
  | {
      id: string
      label: string
      type: 'image'
      src: string
      alt: string
    }
  | {
      id: string
      label: string
      type: 'video'
      src: string
      poster?: string
      alt: string
    }

// Reemplaza estas rutas con los nombres exactos de tus archivos guardados en el proyecto
// Ejemplo si están en public/landing/: '/landing/mi-imagen.png' o '/landing/mi-demo.mp4'
const CAROUSEL_SLIDES: CarouselSlide[] = [
  {
    id: 'slide-1',
    label: 'Vista 1',
    type: 'image',
    src: '/landing/carta-6.png',
    alt: 'Vista previa de carta digital 1',
  },
  {
    id: 'slide-2',
    label: 'Vista 2',
    type: 'image',
    src: '/landing/carta-8.png',
    alt: 'Vista previa de carta digital 2',
  },
  {
    id: 'slide-3',
    label: 'Video Demo',
    type: 'video',
    src: '/landing/demo-video.mp4',
    poster: '/landing/carta-4.png', // Imagen previa opcional mientras carga el video
    alt: 'Video demostrativo del menú digital',
  },
]

export function Hero({ trial }: { trial: number }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || CAROUSEL_SLIDES.length <= 1) return
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length)
    }, 4500)
    return () => clearInterval(timer)
  }, [paused])

  return (
    <section id="top" className="overflow-x-clip bg-gradient-to-b from-cream to-orange-50/60">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-14">
        <div>
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium">
              <span className="h-2 w-2 rounded-full bg-accent" /> Tu restaurante, más digital que nunca
            </span>
          </Reveal>
          <Reveal delay={100}>
            <h1 className="mt-6 font-display text-[2.5rem] font-extrabold leading-[1.05] tracking-tight text-gray-900 sm:text-6xl xl:text-7xl">
              Tu carta digital con QR y{' '}
              <span className="text-accent underline decoration-accent/40 decoration-[3px] underline-offset-[10px]">
                pedidos directos por WhatsApp.
              </span>
            </h1>
          </Reveal>
          <Reveal delay={200}>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-gray-600">
              Digitaliza tu carta, muestra tus platos y permite que tus clientes realicen pedidos desde su celular. Sin complicaciones y sin comisiones por venta.
            </p>
          </Reveal>
          <Reveal delay={300}>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                to="/registro"
                className="w-full rounded-full bg-accent px-8 py-4 text-center text-lg font-bold text-white shadow-xl shadow-accent/30 transition hover:-translate-y-0.5 hover:bg-brand-700 sm:w-auto"
              >
                Crear mi carta gratis
              </Link>
              <a
                href="#como-funciona"
                className="w-full rounded-full border border-gray-300 bg-white px-8 py-4 text-center text-lg font-semibold text-gray-900 transition hover:bg-gray-50 sm:w-auto"
              >
                Ver cómo funciona
              </a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-2 text-sm font-medium text-gray-700">
              <li className="flex items-center gap-1.5">
                <I n="check" className="h-4 w-4 text-accent" />
                {trial > 0 ? `${trial} días gratis · Sin tarjeta de crédito` : 'Sin tarjeta de crédito'}
              </li>
              <li className="flex items-center gap-1.5">
                <I n="check" className="h-4 w-4 text-accent" />
                Sin comisiones por venta
              </li>
            </ul>
          </Reveal>
        </div>

        {/* Contenedor con margen horizontal para que los flotantes respiren afuera */}
        <Reveal delay={250} className="relative mx-auto sm:px-10">
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="relative h-[560px] w-[272px] sm:h-[610px] sm:w-[300px]"
          >
            {/* MARCO FIJO DEL CELULAR (NO SE MUEVE) */}
            <div className="relative h-full w-full rounded-[2.8rem] border-[9px] border-gray-900 bg-gray-950 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] ring-1 ring-white/15">
              {/* Botones físicos laterales decorativos */}
              <span className="absolute -left-[12px] top-24 h-8 w-[3px] rounded-l bg-gray-800" />
              <span className="absolute -left-[12px] top-36 h-12 w-[3px] rounded-l bg-gray-800" />
              <span className="absolute -right-[12px] top-28 h-14 w-[3px] rounded-r bg-gray-800" />

              {/* Isla / altavoz superior fijo */}
              <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 flex h-5 w-24 -translate-x-1/2 items-center justify-end rounded-full bg-black px-2">
                <span className="h-2 w-2 rounded-full bg-gray-800 ring-1 ring-gray-700" />
              </div>

              {/* PANTALLA INTERNA DEL CARRUSEL (IMÁGENES Y VIDEOS) */}
              <div className="relative h-full w-full overflow-hidden rounded-[2.2rem] bg-black">
                <div
                  className="flex h-full w-full transition-transform duration-700 ease-out"
                  style={{ transform: `translateX(-${activeSlide * 100}%)` }}
                >
                  {CAROUSEL_SLIDES.map((slide) => (
                    <div key={slide.id} className="relative h-full w-full shrink-0 select-none">
                      {slide.type === 'video' ? (
                        <video
                          src={slide.src}
                          poster={slide.poster}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={slide.src}
                          alt={slide.alt}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Barra home inferior estilo iOS */}
                <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 h-1 w-24 -translate-x-1/2 rounded-full bg-white/60" />
              </div>
            </div>

            {/* Indicadores del carrusel debajo del celular */}
            <div className="mt-4 flex items-center justify-center gap-2">
              {CAROUSEL_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Ver ${slide.label}`}
                  className={`h-2 rounded-full transition-all ${
                    activeSlide === idx ? 'w-6 bg-accent' : 'w-2 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              ))}
            </div>

            {/* QR flotante hacia la izquierda */}
            <div className="pointer-events-none absolute -left-3 top-8 z-20 animate-float rounded-2xl bg-white p-3 text-center shadow-xl sm:-left-20 sm:top-10">
              <QrArt className="h-[88px] w-[88px] text-gray-900" />
              <p className="mt-1 text-[10px] font-extrabold tracking-wider">ESCANÉAME</p>
            </div>

            {/* Notificación movida hacia afuera (abajo/derecha sin invadir la pantalla) */}
            <div className="pointer-events-none absolute -bottom-2 -right-2 z-20 flex animate-toast items-center gap-3 rounded-2xl bg-gray-900 p-3.5 pr-5 text-white shadow-2xl sm:-right-24 sm:bottom-12">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent">
                <I n="bell" />
              </span>
              <div className="text-sm leading-tight">
                <p className="font-bold">¡Pedido recibido!</p>
                <p className="mt-0.5 text-gray-200">
                  Nuevo pedido por<br />WhatsApp
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}