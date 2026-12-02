import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE = 'https://tucartape.com'

// Rutas internas / de acceso que Google no debe mostrar en resultados
const NOINDEX_PREFIXES = [
  '/login',
  '/registro',
  '/reset-password',
  '/empezar',
  '/pedido',
  '/panel',
  '/superadmin',
]

function setRobots(noindex: boolean) {
  let tag = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
  if (!noindex) {
    tag?.remove()
    return
  }
  if (!tag) {
    tag = document.createElement('meta')
    tag.name = 'robots'
    document.head.appendChild(tag)
  }
  tag.content = 'noindex'
}

function setCanonical(href: string | null) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) {
    link?.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = href
}

/** Debe ir dentro de <BrowserRouter>. No dibuja nada. */
export default function SeoByRoute() {
  const { pathname } = useLocation()

  useEffect(() => {
    const host = window.location.hostname.toLowerCase()
    const isMainDomain = host === 'tucartape.com' || host === 'www.tucartape.com'
    const isAppSubdomain = host.startsWith('app.')

    const isNoIndexRoute = NOINDEX_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(p + '/'),
    )

    setRobots(isAppSubdomain || isNoIndexRoute)
    setCanonical(isMainDomain && pathname === '/' ? `${SITE}/` : null)
  }, [pathname])

  return null
}