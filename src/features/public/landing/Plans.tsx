import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { PublicPlansResponse } from '@/types/billing'
import { I } from './shared'

function Item({ on = true, children }: { on?: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-2.5 border-b border-gray-100 py-2.5 text-sm last:border-0 ${on ? 'text-gray-800' : 'text-gray-400'}`}>
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
          on ? 'bg-accent/10 text-accent' : 'bg-gray-100 text-gray-300'
        }`}
      >
        <I n="check" className="h-3 w-3" />
      </span>
      {children}
    </li>
  )
}

export function Plans({ data, trial }: { data: PublicPlansResponse | null | undefined; trial: number }) {
  const plans = data?.plans ?? []
  return (
    <section id="planes" className="scroll-mt-20 bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-accent">Planes</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-gray-900 sm:text-[2.6rem]">Planes simples</h2>
        <p className="mt-3 text-lg text-gray-600">
          {trial > 0 ? `Prueba ${trial} días gratis. ` : ''}Cambia de plan cuando quieras.
        </p>

        <div
          className={`mx-auto mt-12 grid items-stretch gap-6 text-left ${
            plans.length === 3 ? 'max-w-md lg:max-w-6xl lg:grid-cols-3' : 'max-w-md md:max-w-4xl md:grid-cols-2'
          }`}
        >
          {!data && [0, 1].map((k) => <div key={k} className="h-[480px] animate-pulse rounded-3xl bg-gray-100" />)}
          {plans.map((p, i, all) => {
            const featured = all.length >= 2 && i === 1
            const l = p.limits
            return (
              <div
                key={p.id}
                className={`card-pop relative flex flex-col rounded-3xl bg-white p-8 transition-shadow duration-300 ${
                  featured
                    ? 'border-2 border-accent shadow-2xl shadow-accent/15'
                    : 'border border-gray-200 shadow-sm hover:shadow-lg hover:shadow-gray-900/5'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-extrabold">{p.name}</h3>
                  {featured && <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-white">Recomendado</span>}
                </div>
                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-lg font-bold">S/</span>
                  <span className="font-display text-6xl font-bold">{Number(p.price).toFixed(0)}</span>
                  <span className="text-gray-500">/ mes</span>
                </p>
                <ul className="mt-6 flex-1">
                  <Item>{l.max_products < 0 ? 'Productos ilimitados' : `Hasta ${l.max_products} productos`}</Item>
                  <Item>Carta digital + código QR</Item>
                  <Item>Pedidos por WhatsApp</Item>
                  <Item>Importar carta con IA</Item>
                  <Item on={!!l.advanced_theme}>Personalización avanzada</Item>
                  <Item on={!!l.promotions}>Promociones</Item>
                  <Item on={!!l.stats}>Estadísticas</Item>
                  <Item>Pedidos Ilimitados</Item>
                  {l.max_branches > 1 && <Item>Hasta {l.max_branches} sucursales</Item>}
                </ul>
                <Link
                  to={`/registro?plan=${p.code}`}
                  className={`mt-7 rounded-full px-5 py-3.5 text-center font-bold transition ${
                    featured
                      ? 'bg-accent text-white shadow-lg shadow-accent/30 hover:-translate-y-0.5 hover:bg-brand-700'
                      : 'border border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white'
                  }`}
                >
                  {trial > 0 ? `Probar ${trial} días gratis` : 'Elegir plan'}
                </Link>
              </div>
            )
          })}
        </div>

        <p className="mt-8 text-sm text-gray-600">Pagas con Yape, Plin o transferencia. Sin comisiones por tus ventas.</p>
      </div>
    </section>
  )
}