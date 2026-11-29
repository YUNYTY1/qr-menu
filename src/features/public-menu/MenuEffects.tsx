import type { CSSProperties } from 'react'

export type MenuEffect =
  | 'none'
  | 'leaves'
  | 'bubbles'
  | 'drops'
  | 'sparks'
  | 'petals'
  | 'sparkles'
  | 'snow'

export const MENU_EFFECT_OPTIONS: { id: MenuEffect; label: string; hint: string }[] = [
  { id: 'none', label: 'Sin efecto', hint: 'Carta limpia sin animaciones ambientales' },
  { id: 'leaves', label: 'Caída de hojas', hint: 'Hojas cayendo con balanceo natural' },
  { id: 'petals', label: 'Pétalos', hint: 'Pétalos suaves flotando y cayendo' },
  { id: 'bubbles', label: 'Burbujas', hint: 'Burbujas translúcidas subiendo con vaivén' },
  { id: 'drops', label: 'Gotas', hint: 'Gotas frescas cayendo suavemente' },
  { id: 'sparks', label: 'Brasas / chispas', hint: 'Chispas cálidas ascendentes con brillo' },
  { id: 'sparkles', label: 'Destellos', hint: 'Pequeños destellos flotantes en la carta' },
  { id: 'snow', label: 'Nieve suave', hint: 'Copos ligeros descendiendo con brisa' },
]

interface Particle {
  left: string
  size: number
  duration: string
  delay: string
  sway: string
  opacity: number
}

const PARTICLES: Particle[] = [
  { left: '6%', size: 17, duration: '7.5s', delay: '0s', sway: '22px', opacity: 0.82 },
  { left: '14%', size: 12, duration: '9.5s', delay: '-2.6s', sway: '-18px', opacity: 0.55 },
  { left: '23%', size: 19, duration: '8.2s', delay: '-5.1s', sway: '26px', opacity: 0.78 },
  { left: '32%', size: 13, duration: '10.2s', delay: '-1.8s', sway: '-16px', opacity: 0.52 },
  { left: '42%', size: 18, duration: '7.8s', delay: '-4.2s', sway: '20px', opacity: 0.8 },
  { left: '52%', size: 12, duration: '9.8s', delay: '-6.4s', sway: '-24px', opacity: 0.58 },
  { left: '63%', size: 20, duration: '8.4s', delay: '-2.1s', sway: '18px', opacity: 0.76 },
  { left: '73%', size: 13, duration: '10.5s', delay: '-4.9s', sway: '-20px', opacity: 0.54 },
  { left: '83%', size: 17, duration: '7.9s', delay: '-3.3s', sway: '22px', opacity: 0.82 },
  { left: '92%', size: 14, duration: '9.2s', delay: '-1.2s', sway: '-15px', opacity: 0.65 },
  { left: '19%', size: 10, duration: '11s', delay: '-7.2s', sway: '14px', opacity: 0.45 },
  { left: '69%', size: 11, duration: '10.8s', delay: '-5.8s', sway: '-14px', opacity: 0.48 },
]

function renderGlyph(effect: Exclude<MenuEffect, 'none'>, size: number) {
  switch (effect) {
    case 'leaves':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none">
          <path
            d="M19.5 3.5c-7.2 0-13.2 4.6-15 11.3-.4 1.5-.5 3-.3 4.5l6.2-6.2a1 1 0 0 1 1.4 1.4l-6.2 6.2c1.5.2 3 .1 4.5-.3 6.7-1.8 11.3-7.8 11.3-15V3.5h-6.6z"
            fill="#22c55e"
          />
          <path
            d="M19.5 3.5c-4.5 2.5-8 6-10.5 10.5"
            stroke="#86efac"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'petals':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none">
          <path
            d="M12 2.5c3.8 3.2 5.8 7 5.8 10.8a5.8 5.8 0 1 1-11.6 0C6.2 9.5 8.2 5.7 12 2.5z"
            fill="#fb7185"
          />
          <path
            d="M12 6.5v10.5"
            stroke="#fecdd3"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'bubbles':
      return (
        <span
          className="relative block rounded-full border border-sky-200/90 bg-gradient-to-br from-white/55 via-sky-200/25 to-sky-400/15 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_8px_rgba(56,189,248,0.2)]"
          style={{ width: size, height: size }}
        >
          <span
            className="absolute rounded-full bg-white/80"
            style={{
              width: Math.max(3, Math.round(size * 0.24)),
              height: Math.max(3, Math.round(size * 0.24)),
              top: Math.max(2, Math.round(size * 0.18)),
              left: Math.max(2, Math.round(size * 0.2)),
            }}
          />
        </span>
      )
    case 'drops':
      return (
        <svg
          viewBox="0 0 24 24"
          width={Math.max(10, Math.round(size * 0.72))}
          height={size}
          fill="none"
        >
          <path
            d="M12 2.5 6 11a7.4 7.4 0 1 0 12 0L12 2.5z"
            fill="#38bdf8"
          />
          <path
            d="M9.5 13.5a3.2 3.2 0 0 0 2.5 2.8"
            stroke="#e0f2fe"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'sparks':
      return (
        <span
          className="block rounded-full bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_12px_rgba(251,146,60,0.95)]"
          style={{
            width: Math.max(6, Math.round(size * 0.45)),
            height: Math.max(8, Math.round(size * 0.65)),
          }}
        />
      )
    case 'sparkles':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none">
          <path
            d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2z"
            fill="#fbbf24"
          />
        </svg>
      )
    case 'snow':
      return (
        <span
          className="block rounded-full bg-white/95 shadow-[0_0_6px_rgba(255,255,255,0.85)]"
          style={{
            width: Math.max(6, Math.round(size * 0.5)),
            height: Math.max(6, Math.round(size * 0.5)),
          }}
        />
      )
  }
}

export function MenuEffects({ effect }: { effect?: MenuEffect | null }) {
  if (!effect || effect === 'none') return null

  const upward = effect === 'bubbles' || effect === 'sparks'
  const animName = upward ? 'underty-rise-swing' : 'underty-fall-swing'

  return (
    <>
      <style>{`
        @keyframes underty-fall-swing {
          0% {
            top: -32px;
            transform: translateX(0px) rotate(0deg) scale(0.92);
            opacity: 0;
          }
          12% {
            opacity: var(--fx-opacity, 0.75);
          }
          50% {
            transform: translateX(var(--fx-sway, 20px)) rotate(135deg) scale(1);
          }
          88% {
            opacity: var(--fx-opacity, 0.75);
          }
          100% {
            top: calc(100% + 32px);
            transform: translateX(0px) rotate(270deg) scale(0.95);
            opacity: 0;
          }
        }
        @keyframes underty-rise-swing {
          0% {
            bottom: -32px;
            transform: translateX(0px) scale(0.84);
            opacity: 0;
          }
          12% {
            opacity: var(--fx-opacity, 0.75);
          }
          50% {
            transform: translateX(var(--fx-sway, 20px)) scale(1.06);
          }
          88% {
            opacity: var(--fx-opacity, 0.75);
          }
          100% {
            bottom: calc(100% + 32px);
            transform: translateX(0px) scale(0.96);
            opacity: 0;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .underty-fx-item {
            animation: none !important;
            display: none !important;
          }
        }
      `}</style>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      >
        {PARTICLES.map((pt, idx) => {
          const style: CSSProperties = {
            left: pt.left,
            animation: `${animName} ${pt.duration} ease-in-out ${pt.delay} infinite`,
            ['--fx-sway' as string]: pt.sway,
            ['--fx-opacity' as string]: pt.opacity,
          }
          return (
            <span key={idx} className="underty-fx-item absolute block" style={style}>
              {renderGlyph(effect, pt.size)}
            </span>
          )
        })}
      </div>
    </>
  )
}