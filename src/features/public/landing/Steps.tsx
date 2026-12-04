import { useState } from 'react'
import { Link } from 'react-router-dom'
import { I, QrArt, Reveal, useReveal } from './shared'

// ✏️ VIDEO "CÓMO FUNCIONA"
// Opción A (archivo propio): deja youtubeId vacío y guarda el video en public/landing/demo-video.mp4
// Opción B (YouTube): pon solo el código del video, por ejemplo 'dQw4w9WgXcQ' (lo que va después de v=)
// vertical: true si el video fue grabado con el celular (9:16); false si es de computadora (16:9)
const VIDEO = {
  src: '/landing/demo-video.mp4',
  poster: '/landing/carta-4.png',
  youtubeId: '',
  vertical: true,
}

function PlayBadge({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.2-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z" />
    </svg>
  )
}

/** Reproductor liviano: no descarga el video hasta que la persona toca play. */
function VideoPlayer() {
  const [started, setStarted] = useState(false)
  const [failed, setFailed] = useState(false)
  const [posterOk, setPosterOk] = useState(true)

  const frame = VIDEO.vertical
    ? 'mx-auto aspect-[9/16] w-full max-w-[290px] rounded-[2.4rem] border-[8px] border-gray-900'
    : 'aspect-video w-full rounded-3xl border border-gray-200'

  return (
    <div className={`relative overflow-hidden bg-gray-900 shadow-2xl shadow-gray-900/20 ${frame}`}>
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-gray-300">
          <PlayBadge className="h-10 w-10 text-accent" />
          <p className="text-sm font-semibold text-white">El video estará disponible muy pronto</p>
        </div>
      ) : started ? (
        VIDEO.youtubeId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${VIDEO.youtubeId}?autoplay=1&rel=0`}
            title="Cómo funciona TuCartaPe"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        ) : (
          <video
            src={VIDEO.src}
            poster={VIDEO.poster}
            controls
            autoPlay
            playsInline
            onError={() => setFailed(true)}
            className="h-full w-full bg-black object-contain"
          />
        )
      ) : (
        <button
          type="button"
          onClick={() => setStarted(true)}
          aria-label="Reproducir video: cómo funciona TuCartaPe"
          className="group relative block h-full w-full"
        >
          {posterOk && (
            <img
              src={VIDEO.poster}
              alt=""
              loading="lazy"
              onError={() => setPosterOk(false)}
              className="h-full w-full object-cover opacity-90 transition duration-500 group-hover:scale-105 group-hover:opacity-100"
            />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-gray-900/70 via-gray-900/10 to-transparent" />
          <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-white shadow-2xl shadow-accent/50 transition duration-300 group-hover:scale-110">
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/40" aria-hidden="true" />
            <PlayBadge className="relative ml-1 h-9 w-9" />
          </span>
          <span className="absolute inset-x-0 bottom-5 text-center text-sm font-bold text-white">Ver video</span>
        </button>
      )}
    </div>
  )
}

export function Steps() {
  const [ref, shown] = useReveal<HTMLDivElement>()
  const items = ['Ceviche clásico · S/ 32', 'Pollo a la brasa · S/ 18', 'Chicha morada · S/ 8']
  const card =
    'card-pop rounded-3xl border border-orange-100 bg-cream p-7 transition-shadow duration-300 hover:shadow-lg hover:shadow-orange-900/5'
  const num = 'font-display text-5xl font-bold text-accent'
  const iconBox = 'flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white'

  return (
    <section id="como-funciona" className="scroll-mt-20 bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4">
        <p className="text-sm font-bold uppercase tracking-wider text-accent">Así funciona TuCartaPe</p>
        <h2 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-gray-900 sm:text-[2.6rem]">
          Tres pasos y tu carta está lista.
        </h2>

        <div ref={ref} className="mx-auto mt-12 grid max-w-xl gap-6 md:max-w-2xl lg:max-w-none lg:grid-cols-3">
          {/* 01 */}
          <div className={card}>
            <div className="flex items-start justify-between">
              <span className={num}>01</span>
              <span className={iconBox}><I n="upload" /></span>
            </div>
            <div className="mt-5 h-[190px] space-y-2.5 rounded-2xl bg-gray-100 p-4">
              {items.map((t, i) => (
                <div
                  key={t}
                  style={{ transitionDelay: `${i * 220}ms` }}
                  className={`rounded-lg border border-dashed border-accent/50 bg-white px-3 py-2.5 text-sm font-medium transition-all duration-500 ${
                    shown ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0'
                  }`}
                >
                  {t}
                </div>
              ))}
            </div>
            <h3 className="mt-6 text-xl font-extrabold">Digitaliza tu carta</h3>
            <p className="mt-1 text-gray-600">Sube tu carta o registra tus productos.</p>
          </div>

          {/* 02 */}
          <div className={`${card} shadow-xl shadow-orange-900/5 lg:-mt-2`}>
            <div className="flex items-start justify-between">
              <span className={num}>02</span>
              <span className={iconBox}><I n="qr" /></span>
            </div>
            <div className="mt-5 flex h-[190px] items-center justify-center rounded-2xl bg-gray-100">
              <div
                className={`rounded-2xl bg-white p-3 shadow-lg transition-all duration-700 ${
                  shown ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
                }`}
              >
                <QrArt className="h-[130px] w-[130px] text-gray-900" />
              </div>
            </div>
            <h3 className="mt-6 text-xl font-extrabold">Comparte tu código QR</h3>
            <p className="mt-1 text-gray-600">Tus clientes podrán acceder a tu productos desde cualquier celular.</p>
          </div>

          {/* 03 */}
          <div className={card}>
            <div className="flex items-start justify-between">
              <span className={num}>03</span>
              <span className={iconBox}><I n="chat" /></span>
            </div>
            <div className="mt-5 flex h-[190px] flex-col justify-center gap-2.5 rounded-2xl bg-gray-100 p-4 text-sm">
              <p
                style={{ transitionDelay: '300ms' }}
                className={`ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 transition-all duration-500 ${
                  shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
                }`}
              >
                Hola, quiero pedir: 1 Ceviche clásico, 2 Chicha morada
              </p>
              <p
                style={{ transitionDelay: '1100ms' }}
                className={`max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 transition-all duration-500 ${
                  shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
                }`}
              >
                ¡Recibido! Ya lo preparamos
              </p>
            </div>
            <h3 className="mt-6 text-xl font-extrabold">Recibe pedidos por WhatsApp</h3>
            <p className="mt-1 text-gray-600">Tus clientes seleccionan sus productos y te envían el pedido directamente.</p>
          </div>
        </div>

        {/* Video: míralo en acción */}
        <div className="mt-16 grid items-center gap-10 rounded-[2rem] border border-orange-100 bg-gradient-to-br from-cream to-orange-50/60 p-6 sm:p-10 lg:mt-24 lg:grid-cols-[1fr_auto] lg:gap-16 lg:p-14">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-wider text-accent">Míralo en acción</p>
            <h3 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-gray-900 sm:text-4xl">
              Mira cómo funciona, paso a paso.
            </h3>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-gray-600">
              En el video te mostramos cómo se crea una carta digital y cómo llegan los pedidos a tu WhatsApp.
            </p>
            <Link
              to="/registro"
              className="mt-7 inline-block rounded-full bg-accent px-7 py-3.5 font-bold text-white shadow-lg shadow-accent/30 transition hover:-translate-y-0.5 hover:bg-brand-700"
            >
              Crear mi carta gratis
            </Link>
          </Reveal>

          <Reveal delay={150} className={VIDEO.vertical ? '' : 'lg:w-[520px]'}>
            <VideoPlayer />
          </Reveal>
        </div>
      </div>
    </section>
  )
}