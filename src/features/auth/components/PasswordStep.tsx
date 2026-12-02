import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { MIN_PASSWORD_LENGTH } from '../authConstants'
import { LockIcon } from './AuthIcons'
import { AuthCard, ErrorMessage, PRIMARY_BUTTON_CLASS, PasswordField } from './AuthUi'

interface Props {
  accountEmail: string
  newPassword: string
  onNewPassword: (v: string) => void
  confirmPassword: string
  onConfirmPassword: (v: string) => void
  showPassword: boolean
  onToggleShow: () => void
  error: string | null
  busy: boolean
  onSubmit: (e: FormEvent) => void
  onUseOtherAccount: () => void
}

/** Pantalla "Crea tu contraseña" (cuentas de Google o con clave temporal). */
export default function PasswordStep({
  accountEmail,
  newPassword,
  onNewPassword,
  confirmPassword,
  onConfirmPassword,
  showPassword,
  onToggleShow,
  error,
  busy,
  onSubmit,
  onUseOtherAccount,
}: Props) {
  return (
    <AuthCard
      icon={<LockIcon className="h-6 w-6" />}
      title="Crea tu contraseña"
      subtitle={
        <>
          Así podrás entrar con <strong>{accountEmail}</strong> y tu contraseña nueva.
        </>
      }
    >
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <PasswordField
          id="new-password"
          label="Contraseña"
          value={newPassword}
          onChange={onNewPassword}
          placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
          show={showPassword}
          onToggleShow={onToggleShow}
          highlight
          autoFocus
        />
        <PasswordField
          id="confirm-password"
          label="Repite tu contraseña"
          value={confirmPassword}
          onChange={onConfirmPassword}
          placeholder="Escríbela otra vez"
          show={showPassword}
        />

        <ErrorMessage text={error} />

        <Button type="submit" loading={busy} className={PRIMARY_BUTTON_CLASS}>
          Guardar y continuar
        </Button>
      </form>

      <div className="mt-5 flex justify-center text-xs text-slate-600">
        <button
          type="button"
          onClick={onUseOtherAccount}
          className="text-slate-500 hover:text-slate-800 hover:underline"
        >
          Usar otra cuenta o correo
        </button>
      </div>
    </AuthCard>
  )
}