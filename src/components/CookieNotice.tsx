import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

// Aviso informativo de almacenamiento en el navegador.
// Si algún día agregas Google Analytics, Meta Pixel u otra publicidad, este aviso NO basta:
// ahí hace falta un banner con "Aceptar" y "Rechazar", y esos scripts no deben cargar antes de aceptar.
const KEY = 'tucartape_cookie_notice_v1'

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export default function CookieNotice() {
  const [visible, setVisible] = useState(false)
  const { pathname } = useLocation()
  // No se muestra en la carta pública ni en el ticket, para no tapar el carrito de los clientes
  const hidden = pathname.startsWith('/m/') || pathname.startsWith('/pedido/')

  // Se muestra con un pequeño retraso para no tapar la carga inicial de la página
  useEffect(() => {
    if (wasDismissed()) return
    const t = setTimeout(() => setVisible(true), 1200)
    return () => clearTimeout(t)
  }, [])

  function close() {
    setVisible(false)
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      // si el navegador no deja guardar, simplemente se cierra
    }
  }

  if (!visible || hidden) return null

  return (
    <div
      role="region"
      aria-label="Aviso sobre cookies y almacenamiento"
      className="fixed inset-x-3 bottom-3 z-40 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-sm"
    >
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl shadow-gray-900/15">
        <p className="text-sm font-bold text-gray-900">🍪 Usamos almacenamiento esencial</p>
        <p className="mt-1 text-[13px] leading-relaxed text-gray-600">
          Guardamos en tu navegador solo lo necesario para mantener tu sesión iniciada y recordar preferencias. No usamos
          cookies de publicidad.{' '}
          <Link to="/privacidad" className="font-semibold text-accent hover:underline">
            Más información
          </Link>
        </p>
        <button
          type="button"
          onClick={close}
          className="mt-3 w-full rounded-full bg-gray-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-black active:scale-95"
        >
          Entendido
        </button>
      </div>
    </div>
  )
}