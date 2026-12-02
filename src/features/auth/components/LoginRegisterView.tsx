import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { MIN_PASSWORD_LENGTH, type AuthTab, type Mode } from '../authConstants'
import { EyeIcon, EyeOffIcon, GoogleIcon, LockIcon, MailIcon, UserIcon } from './AuthIcons'
import { ErrorMessage, FieldLabel, InfoMessage, PRIMARY_BUTTON_CLASS, inputClass } from './AuthUi'

interface Props {
  mode: Mode
  activeTab: AuthTab
  plan: string
  name: string
  onName: (v: string) => void
  email: string
  onEmail: (v: string) => void
  password: string
  onPassword: (v: string) => void
  showPassword: boolean
  onToggleShow: () => void
  acceptTerms: boolean
  onAcceptTerms: (v: boolean) => void
  error: string | null
  info: string | null
  busy: boolean
  googleBusy: boolean
  onSubmit: (e: FormEvent) => void
  onSwitchTab: (tab: AuthTab) => void
  onToggleForgot: () => void
  onGoogle: () => void
}

/** Campo con ícono a la izquierda. */
function IconField({
  id,
  label,
  icon,
  children,
}: {
  id: string
  label: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3.5 text-slate-400">{icon}</span>
        {children}
      </div>
    </div>
  )
}

function Header({ mode, activeTab, plan, onSwitchTab }: Pick<Props, 'mode' | 'activeTab' | 'plan' | 'onSwitchTab'>) {
  const tabClass = (active: boolean) =>
    `rounded-xl py-2.5 text-sm font-bold transition ${
      active ? 'bg-[#f05a1a] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
    }`

  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex w-full max-w-[300px] items-center justify-center rounded-3xl bg-[#fbf5ee]/90 px-6 py-4 shadow-[0_14px_34px_-18px_rgba(107,68,35,0.28)]">
        <img
          src="/landing/logo-underty.png"
          alt="TuCartaPe By Underty"
          className="h-28 w-auto object-contain sm:h-32"
        />
      </div>

      <div
        role="tablist"
        aria-label="Autenticación"
        className="mt-5 grid w-full grid-cols-2 rounded-2xl bg-[#fbf5ee]/85 p-1 ring-1 ring-[#6b4423]/15"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'login'}
          onClick={() => onSwitchTab('login')}
          className={tabClass(activeTab === 'login')}
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'register'}
          onClick={() => onSwitchTab('register')}
          className={tabClass(activeTab === 'register')}
        >
          Crear cuenta
        </button>
      </div>

      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[30px]">
        {mode === 'login' ? 'Bienvenido de nuevo' : mode === 'register' ? 'Crea tu cuenta' : 'Recuperar contraseña'}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        {mode === 'login'
          ? 'Ingresa a tu cuenta para continuar.'
          : mode === 'register'
            ? plan
              ? `Empieza gratis · Plan seleccionado: ${plan}`
              : 'Empieza gratis. Sin tarjeta.'
            : 'Te enviaremos un código a tu correo.'}
      </p>
    </div>
  )
}

/** Pantalla principal: iniciar sesión, crear cuenta y pedir código para recuperar contraseña. */
export default function LoginRegisterView(p: Props) {
  const { mode, activeTab } = p

  return (
    <>
      <Header mode={mode} activeTab={activeTab} plan={p.plan} onSwitchTab={p.onSwitchTab} />

      {!supabaseConfigured && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el archivo .env.
        </div>
      )}

      <form onSubmit={p.onSubmit} className="mt-6 space-y-4">
        {mode === 'register' && (
          <IconField id="auth-name" label="Tu nombre" icon={<UserIcon />}>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={p.name}
              onChange={(e) => p.onName(e.target.value)}
              placeholder="Ej. María Pérez"
              className={inputClass('pl-10 pr-4')}
            />
          </IconField>
        )}

        <IconField id="auth-email" label="Correo electrónico" icon={<MailIcon />}>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={p.email}
            onChange={(e) => p.onEmail(e.target.value)}
            placeholder="Ingresa tu correo electrónico"
            className={inputClass('pl-10 pr-4', true)}
          />
        </IconField>

        {mode !== 'forgot' && (
          <IconField id="auth-password" label="Contraseña" icon={<LockIcon />}>
            <input
              id="auth-password"
              type={p.showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={p.password}
              onChange={(e) => p.onPassword(e.target.value)}
              placeholder={mode === 'register' ? `Mínimo ${MIN_PASSWORD_LENGTH} caracteres` : 'Ingresa tu contraseña'}
              className={inputClass('pl-10 pr-11')}
            />
            <button
              type="button"
              onClick={p.onToggleShow}
              aria-label={p.showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-3 flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {p.showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </IconField>
        )}

        {mode === 'register' && (
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
            <input
              type="checkbox"
              checked={p.acceptTerms}
              onChange={(e) => p.onAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#f05a1a]"
            />
            <span>
              Acepto los{' '}
              <Link to="/terminos" target="_blank" className="font-semibold text-[#f05a1a] hover:underline">
                Términos y condiciones
              </Link>{' '}
              y la{' '}
              <Link to="/privacidad" target="_blank" className="font-semibold text-[#f05a1a] hover:underline">
                Política de privacidad
              </Link>
              .
            </span>
          </label>
        )}

        <ErrorMessage text={p.error} />
        <InfoMessage text={p.info} />

        <Button type="submit" loading={p.busy} className={`mt-2 ${PRIMARY_BUTTON_CLASS}`}>
          {mode === 'login' ? 'Iniciar sesión' : mode === 'register' ? 'Crear cuenta' : 'Enviar código'}
        </Button>

        {mode !== 'register' && (
          <div className="pt-0.5 text-center">
            <button
              type="button"
              className="text-xs font-medium text-[#f05a1a] hover:underline"
              onClick={p.onToggleForgot}
            >
              {mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver a iniciar sesión'}
            </button>
          </div>
        )}

        {mode !== 'forgot' && (
          <>
            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-slate-300/60" />
              <span className="text-xs font-medium text-slate-500">o</span>
              <div className="h-px flex-1 bg-slate-300/60" />
            </div>

            <button
              type="button"
              disabled={p.googleBusy}
              onClick={p.onGoogle}
              className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200/90 bg-white text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
            >
              <GoogleIcon />
              <span>{p.googleBusy ? 'Redirigiendo...' : 'Continuar con Google'}</span>
            </button>
          </>
        )}

        <p className="pt-2 text-center text-xs text-slate-600">
          {activeTab === 'login' ? (
            <>
              ¿Aún no tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => p.onSwitchTab('register')}
                className="font-bold text-[#f05a1a] hover:underline"
              >
                Empieza gratis
              </button>
            </>
          ) : (
            <>
              ¿Ya tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => p.onSwitchTab('login')}
                className="font-bold text-[#f05a1a] hover:underline"
              >
                Inicia sesión
              </button>
            </>
          )}
        </p>
      </form>
    </>
  )
}