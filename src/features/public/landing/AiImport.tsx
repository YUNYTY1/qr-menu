import { I, Food, FOOD, Reveal } from './shared'
import mascotaImg from './mascota-underty.png'

export function AiImport() {
  const rows = [
    ['Ceviche clásico ........ 32', FOOD.ceviche],
    ['Pollo a la brasa ...... 18', FOOD.pollo],
    ['Lomo a la parrilla .... 38', FOOD.lomo],
    ['Chicha morada ......... 8', null],
  ] as const

  return (
    <section className="overflow-x-clip bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4">
        {/* Panel oscuro dentro de la página: destaca la novedad sin cortar el fondo */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gray-900 px-6 py-12 text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-orange-400/10 blur-3xl" aria-hidden="true" />

          <div className="relative grid items-end gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-accent">
                <I n="sparkle" className="h-4 w-4" /> Novedad · Inteligencia artificial
              </p>
              <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight sm:text-[2.6rem]">
                Tu carta en PDF. Tus productos de manera digital en segundos.
              </h2>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-300">
                Sube una fotografía o PDF de tu carta y nuestra inteligencia artificial identifica categorías, productos y precios.
                Revisa, corrige y publica.
              </p>
            </div>

            <Reveal delay={150} className="flex justify-center lg:justify-end">
              <img
                src={mascotaImg}
                alt="Mascota UNDERTY cocinando"
                className="h-52 w-auto object-contain drop-shadow-2xl sm:h-64 lg:h-72"
              />
            </Reveal>
          </div>

          <div className="relative mt-10 flex flex-col items-center gap-6 md:flex-row">
            <div className="card-pop relative w-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06] p-6 md:flex-1">
              <p className="flex items-center gap-2 text-sm text-gray-300">
                <I n="file" className="h-4 w-4" /> carta-restaurante.pdf
              </p>
              <div className="mt-4 space-y-3 font-display text-sm text-gray-400">
                {rows.map(([t]) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 h-12 animate-scan bg-gradient-to-b from-transparent via-accent/40 to-transparent">
                <span className="absolute inset-x-0 top-1/2 h-0.5 bg-accent" />
              </div>
            </div>

            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/40">
              <I n="sparkle" className="h-7 w-7" />
            </span>

            <div className="card-pop w-full space-y-2.5 rounded-3xl bg-cream p-3 text-gray-900 md:flex-1">
              {[FOOD.ceviche, FOOD.pollo, FOOD.lomo].map((it, i) => (
                <Reveal key={it.n} delay={i * 180}>
                  <div className="flex items-center gap-3 rounded-2xl bg-white p-2 pr-4">
                    <Food item={it} className="h-14 w-14 rounded-lg text-xl" />
                    <span className="flex-1 font-bold">{it.n}</span>
                    <span className="font-extrabold text-accent">{it.p}</span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}