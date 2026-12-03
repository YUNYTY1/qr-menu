import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { I, Reveal } from './shared'

type CarouselSlide =
  | { id: string; label: string; type: 'image'; src: string; alt: string }
  | { id: string; label: string; type: 'video'; src: string; poster?: string; alt: string }

// ✏️ Diapositivas del celular. Las imágenes y el video van en la carpeta public/landing/
// - Imagen: '/landing/mi-imagen.png'
// - Video:  '/landing/demo-video.mp4'  (mejor vertical 9:16, 720x1280, menos de 10 MB)
// Si el video no existe o no carga, esa diapositiva se omite sola (no se ve negra).
const CAROUSEL_SLIDES: CarouselSlide[] = [
  { id: 'slide-1', label: 'Vista 1', type: 'image', src: '/landing/carta-6.png', alt: 'Vista previa de carta digital 1' },
  { id: 'slide-2', label: 'Vista 2', type: 'image', src: '/landing/carta-8.png', alt: 'Vista previa de carta digital 2' },
  {
    id: 'slide-3',
    label: 'Video: cómo funciona',
    type: 'video',
    src: '/landing/demo-video.mp4',
    poster: '/landing/carta-4.png',
    alt: 'Video que muestra cómo funciona TuCartaPe',
  },
]

const IMAGE_SECONDS = 4500

function PlayIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.2-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z" />
    </svg>
  )
}

function PauseIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
    </svg>
  )
}

function SoundIcon({ on, className = 'h-5 w-5' }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" />
      {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 6 6 M22 9l-6 6" />}
    </svg>
  )
}

/** Diapositiva de video: solo se reproduce cuando es la visible, con play/pausa y sonido. */
function VideoSlide({
  slide,
  active,
  onEnded,
  onFailed,
}: {
  slide: Extract<CarouselSlide, { type: 'video' }>
  active: boolean
  onEnded: () => void
  onFailed: () => void
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)

  // Se reproduce al entrar y se reinicia al salir
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (active) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (!reduce) v.play().catch(() => {})
    } else {
      v.pause()
      v.currentTime = 0
      setMuted(true)
    }
  }, [active])

  // React no actualiza bien el atributo "muted": se fija por referencia
  useEffect(() => {
    if (ref.current) ref.current.muted = muted
  }, [muted])

  const toggle = useCallback(() => {
    const v = ref.current
    if (!v) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }, [])

  return (
    <>
      <video
        ref={ref}
        src={slide.src}
        poster={slide.poster}
        muted
        playsInline
        preload="metadata"
        aria-label={slide.alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={onEnded}
        onError={onFailed}
        onClick={toggle}
        className="h-full w-full cursor-pointer object-cover"
      />

      {active && (
        <div className="absolute inset-x-0 bottom-7 z-20 flex items-center justify-between px-3">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? 'Pausar video' : 'Reproducir video'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 active:scale-90"
          >
            {playing ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="flex h-10 items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/75 active:scale-95"
          >
            <SoundIcon on={!muted} className="h-4 w-4" />
            {muted ? 'Activar sonido' : 'Con sonido'}
          </button>
        </div>
      )}

      {/* Botón grande de play cuando está en pausa */}
      {active && !playing && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Reproducir video"
          className="absolute left-1/2 top-1/2 z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-white shadow-xl shadow-accent/40 transition hover:scale-105 active:scale-95"
        >
          <PlayIcon className="ml-0.5 h-7 w-7" />
        </button>
      )}
    </>
  )
}

export function Hero({ trial }: { trial: number }) {
  const [failed, setFailed] = useState<string[]>([])
  const slides = CAROUSEL_SLIDES.filter((s) => !failed.includes(s.id))
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const activeSlide = Math.min(index, slides.length - 1)
  const current = slides[activeSlide]

  const next = useCallback(() => setIndex((i) => (i + 1) % Math.max(slides.length, 1)), [slides.length])

  // Las imágenes rotan solas; el video avanza cuando termina (no se corta a la mitad)
  useEffect(() => {
    if (paused || slides.length <= 1 || !current || current.type !== 'image') return
    const t = setTimeout(next, IMAGE_SECONDS)
    return () => clearTimeout(t)
  }, [paused, slides.length, current, next])

  return (
    <section id="top" className="relative overflow-x-clip bg-gradient-to-b from-cream to-orange-50/60">
      {/* Fondo suave decorativo */}
      <div className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full bg-accent/10 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-orange-200/30 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-4 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pb-20 lg:pt-6">
        <div>
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-200/80 bg-white/80 px-4 py-1.5 text-sm font-semibold text-gray-800 shadow-sm backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              Tu restaurante, más digital que nunca
            </span>
          </Reveal>

          <Reveal delay={100}>
            <h1 className="mt-6 font-display text-[2.4rem] font-bold leading-[1.1] tracking-tight text-gray-900 sm:text-5xl xl:text-[3.5rem]">
              Tu carta digital con QR y <span className="text-accent">pedidos directos por WhatsApp.</span>
            </h1>
          </Reveal>

          <Reveal delay={200}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              Digitaliza tu carta, muestra tus platos y permite que tus clientes realicen pedidos desde su celular. Sin
              complicaciones y sin comisiones por venta.
            </p>
          </Reveal>

          <Reveal delay={300}>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                to="/registro"
                className="w-full rounded-full bg-accent px-8 py-4 text-center text-lg font-bold text-white shadow-xl shadow-accent/30 transition hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-2xl hover:shadow-accent/40 sm:w-auto"
              >
                Crear mi carta gratis
              </Link>
              <a
                href="#como-funciona"
                className="group flex w-full items-center justify-center gap-2.5 rounded-full border border-gray-300 bg-white px-7 py-4 text-center text-lg font-semibold text-gray-900 transition hover:border-gray-400 hover:bg-gray-50 sm:w-auto"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 text-accent transition group-hover:bg-accent group-hover:text-white">
                  <PlayIcon className="ml-0.5 h-3.5 w-3.5" />
                </span>
                Ver cómo funciona
              </a>
            </div>

            <ul className="mt-8 grid max-w-xl gap-3 text-sm font-semibold text-gray-800 sm:grid-cols-3">
              {[
                trial > 0 ? `${trial} días gratis, sin tarjeta` : 'Sin tarjeta de crédito',
                'Sin comisiones por venta',
                'Tus clientes no instalan nada',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2 rounded-xl border border-orange-100 bg-white/70 px-3 py-2.5 shadow-sm backdrop-blur">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                    <I n="check" className="h-3 w-3" />
                  </span>
                  <span className="leading-snug">{t}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        {/* Celular: margen horizontal para que los elementos flotantes respiren afuera */}
        <Reveal delay={250} className="relative mx-auto">
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="relative mx-auto w-[272px] sm:w-[300px]"
          >
            {/* Halo de luz y anillos detrás del celular */}
            <div className="pointer-events-none absolute left-1/2 top-[44%] -z-10 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 sm:h-[560px] sm:w-[560px]" aria-hidden="true">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-accent/25 via-orange-200/40 to-transparent blur-2xl" />
              <div className="absolute inset-8 rounded-full border border-accent/15" />
              <div className="absolute inset-20 rounded-full border border-accent/10" />
            </div>

            <div className="relative h-[560px] sm:h-[610px]">
              {/* Marco fijo del celular */}
              <div className="relative h-full w-full rounded-[2.8rem] border-[9px] border-gray-900 bg-gray-950 shadow-[0_30px_70px_-18px_rgba(0,0,0,0.5)] ring-1 ring-white/15">
                <span className="absolute -left-[12px] top-24 h-8 w-[3px] rounded-l bg-gray-800" />
                <span className="absolute -left-[12px] top-36 h-12 w-[3px] rounded-l bg-gray-800" />
                <span className="absolute -right-[12px] top-28 h-14 w-[3px] rounded-r bg-gray-800" />

                <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 flex h-5 w-24 -translate-x-1/2 items-center justify-end rounded-full bg-black px-2">
                  <span className="h-2 w-2 rounded-full bg-gray-800 ring-1 ring-gray-700" />
                </div>

                {/* Pantalla: imágenes y video */}
                <div className="relative h-full w-full overflow-hidden rounded-[2.2rem] bg-black">
                  <div
                    className="flex h-full w-full transition-transform duration-700 ease-out"
                    style={{ transform: `translateX(-${activeSlide * 100}%)` }}
                  >
                    {slides.map((slide, i) => (
                      <div key={slide.id} className="relative h-full w-full shrink-0 select-none">
                        {slide.type === 'video' ? (
                          <VideoSlide
                            slide={slide}
                            active={i === activeSlide}
                            onEnded={next}
                            onFailed={() => setFailed((f) => (f.includes(slide.id) ? f : [...f, slide.id]))}
                          />
                        ) : (
                          <img src={slide.src} alt={slide.alt} className="h-full w-full object-cover" />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 h-1 w-24 -translate-x-1/2 rounded-full bg-white/60" />
                </div>
              </div>
            </div>

            {/* Sombra en el suelo */}
            <div className="pointer-events-none mx-auto -mt-3 h-4 w-48 rounded-full bg-gray-900/20 blur-xl" aria-hidden="true" />

            {/* Indicadores */}
            {slides.length > 1 && (
              <div className="mt-5 flex items-center justify-center gap-2">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={`Ver ${slide.label}`}
                    aria-current={activeSlide === idx}
                    className={`h-2 rounded-full transition-all ${
                      activeSlide === idx ? 'w-6 bg-accent' : 'w-2 bg-gray-300 hover:bg-gray-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}