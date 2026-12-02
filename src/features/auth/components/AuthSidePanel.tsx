import { Link } from 'react-router-dom'
import type { Mode } from '../authConstants'

/** Panel oscuro de la izquierda (solo se ve en pantallas grandes). */
export default function AuthSidePanel({ mode }: { mode: Mode }) {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:flex">
      <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
      <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" />
      <Link to="/" className="relative inline-flex w-fit items-center transition hover:scale-[1.02]">
        <img
          src="/landing/logo-underty.png"
          alt="TuCartaPe By Underty"
          className="h-20 w-auto object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
        />
      </Link>
      <div className="relative">
        <h2 className="text-4xl font-bold leading-tight">
          {mode === 'register'
            ? 'Crea tu cuenta y arma tu catálogo listo para pedir por WhatsApp.'
            : 'La carta digital de tu negocio, lista para pedir por WhatsApp.'}
        </h2>
        <p className="mt-4 max-w-md text-slate-300">
          Administra productos, precios, promociones y tu código QR desde un solo panel.
        </p>
      </div>
      <p className="relative text-sm text-slate-400">UNDERTY</p>
    </div>
  )
}