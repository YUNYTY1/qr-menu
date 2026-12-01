import { Link } from 'react-router-dom'
import { NAV } from './shared'

export function Footer() {
  return (
    <footer className="bg-gray-900 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <a href="#top" className="inline-flex items-center rounded-xl bg-white/95 px-3 py-2 shadow-sm transition-transform hover:scale-[1.02]">
              <img
                src="/landing/logo-underty.png"
                alt="TuCartaPe By Underty"
                className="h-15 w-auto object-contain sm:h-16"
              />
            </a>
            <p className="mt-3 text-sm text-gray-300">Un producto de Grupo Underty</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            {NAV.map(([label, href]) => <a key={href} href={href} className="hover:text-accent">{label}</a>)}
            <Link to="/login" className="hover:text-accent">Iniciar sesión</Link>
            <Link to="/privacidad" className="hover:text-accent">Privacidad</Link>
          </nav>
        </div>
        <p className="mt-8 border-t border-white/10 pt-6 text-sm text-gray-300">© {new Date().getFullYear()} Grupo Underty</p>
      </div>
    </footer>
  )
}