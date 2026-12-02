import type { ReactNode } from 'react'
import { OTP_LENGTH } from '../authConstants'

// Piezas de diseño que se repiten en todas las pantallas de acceso.

export const PRIMARY_BUTTON_CLASS =
  'h-12 w-full rounded-xl bg-[#f05a1a] text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(240,90,26,0.65)] transition hover:bg-[#dc4e12]'

const CARD_CLASS =
  'rounded-3xl bg-[#fbf5ee]/95 p-7 shadow-[0_14px_34px_-18px_rgba(107,68,35,0.28)]'

/** Clase de un campo de texto. `padding` va aparte porque cambia según tenga ícono o botón. */
export function inputClass(padding: string, highlight = false): string {
  return highlight
    ? `h-12 w-full rounded-xl border border-[#f05a1a] bg-white ${padding} text-sm text-slate-900 placeholder:text-slate-400 shadow-[0_0_0_3px_rgba(240,90,26,0.12)] focus:border-[#f05a1a] focus:outline-none`
    : `h-12 w-full rounded-xl border border-slate-200/90 bg-white ${padding} text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#f05a1a] focus:outline-none`
}

export function AuthCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle: ReactNode
  children: ReactNode
}) {
  return (
    <div className={CARD_CLASS}>
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#fae6d5] text-[#f05a1a]">
        {icon}
      </div>
      <h1 className="text-center text-2xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-2 text-center text-sm text-slate-600">{subtitle}</p>
      {children}
    </div>
  )
}

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-slate-800">
      {children}
    </label>
  )
}

export function ErrorMessage({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {text}
    </p>
  )
}

export function InfoMessage({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
      {text}
    </p>
  )
}

/** Casilla grande para el código de 6 dígitos. */
export function CodeInput({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-center text-xs font-semibold uppercase tracking-wider text-slate-600"
      >
        Código de verificación
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        autoFocus
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
        placeholder={'0'.repeat(OTP_LENGTH)}
        className="h-14 w-full rounded-xl border border-[#f05a1a] bg-white px-4 text-center font-mono text-xl font-bold tracking-[0.28em] text-slate-900 placeholder:text-slate-300 shadow-[0_0_0_3px_rgba(240,90,26,0.12)] focus:border-[#f05a1a] focus:outline-none disabled:bg-slate-100 disabled:opacity-70"
      />
    </div>
  )
}

/** Campo de contraseña de las pantallas de "Crea / Cambia tu contraseña". */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  highlight,
  autoFocus,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  show: boolean
  onToggleShow?: () => void
  highlight?: boolean
  autoFocus?: boolean
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {onToggleShow ? (
        <div className="relative flex items-center">
          <input
            id={id}
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={inputClass('pl-4 pr-24', highlight)}
          />
          <button
            type="button"
            onClick={onToggleShow}
            className="absolute right-3 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            {show ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      ) : (
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClass('px-4', highlight)}
        />
      )}
    </div>
  )
}

export function ResendCodeButton({
  busy,
  cooldown,
  onClick,
}: {
  busy: boolean
  cooldown: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={cooldown > 0 || busy}
      onClick={onClick}
      className="font-bold text-[#f05a1a] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busy ? 'Enviando código...' : cooldown > 0 ? `Reenviar código en ${cooldown}s` : 'Reenviar código'}
    </button>
  )
}