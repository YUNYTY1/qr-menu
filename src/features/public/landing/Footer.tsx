import { Link } from 'react-router-dom'
import { NAV } from './shared'

// ✏️ Datos del pie. Si dejas WHATSAPP vacío ('') ese botón no se muestra.
// Puedes escribirlo con o sin "+" y con espacios: se limpia solo.
const CORREO = 'grupounderty@gmail.com'
const WHATSAPP = '+51989715909'
const TIKTOK = 'https://www.tiktok.com/@matias_he16'

// wa.me solo acepta números, sin "+" ni espacios
const WHATSAPP_DIGITS = WHATSAPP.replace(/\D/g, '')

const colTitle = 'text-xs font-bold uppercase tracking-widest text-gray-400'
const linkCls = 'text-sm text-gray-300 transition hover:text-white'
const iconBtn =
  'flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-gray-200 transition hover:bg-white/20 hover:text-white'

export function Footer() {
  return (
    <footer className="bg-gray-900 text-white">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          {/* Marca */}
          <div>
            <a href="#top" className="inline-flex items-center rounded-xl bg-white/95 px-3 py-2 shadow-sm transition-transform hover:scale-[1.02]">
              <img src="/landing/logo-underty.png" alt="TuCartaPe By Underty" className="h-15 w-auto object-contain sm:h-16" />
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-300">
              Carta digital QR personalizable con pedidos ilimitados por WhatsApp. Simple y sin complicaciones.
            </p>
            <p className="mt-3 text-sm text-gray-400">Un producto de UNDERTY</p>
          </div>

          {/* Producto */}
          <nav aria-label="Producto">
            <h3 className={colTitle}>Producto</h3>
            <ul className="mt-4 space-y-3">
              {NAV.map(([label, href]) => (
                <li key={href}>
                  <a href={href} className={linkCls}>{label}</a>
                </li>
              ))}
              <li>
                <Link to="/login" className={linkCls}>Iniciar sesión</Link>
              </li>
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal">
            <h3 className={colTitle}>Legal</h3>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/terminos" className={linkCls}>Términos y condiciones</Link>
              </li>
              <li>
                <Link to="/privacidad" className={linkCls}>Política de privacidad</Link>
              </li>
              <li>
                <Link to="/libro-de-reclamaciones" className={linkCls}>Libro de Reclamaciones</Link>
              </li>
            </ul>
          </nav>

          {/* Contacto */}
          <div>
            <h3 className={colTitle}>Contacto</h3>
            <p className="mt-4 text-sm text-gray-300">¿Dudas o soporte? Escríbenos.</p>
            <a href={`mailto:${CORREO}`} className="mt-2 block break-all text-sm text-gray-300 transition hover:text-white">
              {CORREO}
            </a>
            <div className="mt-4 flex gap-3">
              {WHATSAPP_DIGITS && (
                <a
                  href={`https://wa.me/${WHATSAPP_DIGITS}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Escríbenos por WhatsApp"
                  className={iconBtn}
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                    <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.27-1.38A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.13.82.83-3.05-.2-.31A8.2 8.2 0 1 1 12.04 20.1Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.09-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.54.06a6.7 6.7 0 0 1-3.3-2.88c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.42-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47a.9.9 0 0 0-.65.3c-.22.25-.85.83-.85 2.03s.87 2.36.99 2.52c.12.16 1.72 2.62 4.16 3.68 1.55.67 2.15.72 2.93.6.48-.07 1.46-.6 1.67-1.17.2-.58.2-1.07.14-1.17-.06-.1-.22-.16-.47-.28Z" />
                  </svg>
                </a>
              )}
              {TIKTOK && (
                <a href={TIKTOK} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className={iconBtn}>
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1 0-5.2c.27 0 .53.04.77.12V9.66a5.7 5.7 0 0 0-.77-.05 5.69 5.69 0 1 0 5.69 5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.25-1.48Z" />
                  </svg>
                </a>
              )}
              <a href={`mailto:${CORREO}`} aria-label="Enviar correo" className={iconBtn}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-sm text-gray-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} UNDERTY. Todos los derechos reservados.</p>
          <p>Lima, Perú 🇵🇪</p>
        </div>
      </div>
    </footer>
  )
}