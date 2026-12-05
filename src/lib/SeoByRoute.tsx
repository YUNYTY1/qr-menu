import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE = 'https://tucartape.com'

// Lista BLANCA: solo estas páginas pueden salir en Google.
// Todo lo demás (login, registro, panel, superadmin, pedidos, cartas /m/..., rutas nuevas
// que agregues en el futuro, subdominios de prueba) lleva "noindex" automáticamente.
const INDEXABLE_PATHS = new Set(['/', '/terminos', '/privacidad', '/libro-de-reclamaciones'])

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
  tag.content = 'noindex, nofollow'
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

    // "/terminos/" y "/terminos" se tratan igual
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
    const indexable = isMainDomain && INDEXABLE_PATHS.has(path)

    setRobots(!indexable)
    // La canónica siempre apunta a la versión https sin "www"
    setCanonical(indexable ? (path === '/' ? `${SITE}/` : `${SITE}${path}`) : null)
  }, [pathname])

  return null
}