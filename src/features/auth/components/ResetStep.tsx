import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { MIN_PASSWORD_LENGTH, OTP_LENGTH } from '../authConstants'
import { LockIcon } from './AuthIcons'
import {
  AuthCard,
  CodeInput,
  ErrorMessage,
  InfoMessage,
  PRIMARY_BUTTON_CLASS,
  PasswordField,
  ResendCodeButton,
} from './AuthUi'

interface Props {
  email: string
  resetCode: string
  onResetCode: (v: string) => void
  recoveryVerified: boolean
  newPassword: string
  onNewPassword: (v: string) => void
  confirmPassword: string
  onConfirmPassword: (v: string) => void
  showPassword: boolean
  onToggleShow: () => void
  error: string | null
  info: string | null
  busy: boolean
  attemptsExceeded: boolean
  resendBusy: boolean
  resendCooldown: number
  onSubmit: (e: FormEvent) => void
  onResend: () => void
  onLeave: () => void
}

/** Pantalla "Cambia tu contraseña" con código enviado al correo. */
export default function ResetStep({
  email,
  resetCode,
  onResetCode,
  recoveryVerified,
  newPassword,
  onNewPassword,
  confirmPassword,
  onConfirmPassword,
  showPassword,
  onToggleShow,
  error,
  info,
  busy,
  attemptsExceeded,
  resendBusy,
  resendCooldown,
  onSubmit,
  onResend,
  onLeave,
}: Props) {
  return (
    <AuthCard
      icon={<LockIcon className="h-6 w-6" />}
      title="Cambia tu contraseña"
      subtitle={
        <>
          Escribe el código de {OTP_LENGTH} dígitos que enviamos a <strong>{email.trim()}</strong> y
          tu nueva contraseña.
        </>
      }
    >
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <CodeInput id="reset-code" value={resetCode} onChange={onResetCode} disabled={recoveryVerified} />
          {recoveryVerified && (
            <p className="mt-1.5 text-center text-xs font-medium text-emerald-700">
              Código verificado. Falta guardar tu nueva contraseña.
            </p>
          )}
        </div>

        <PasswordField
          id="reset-password"
          label="Nueva contraseña"
          value={newPassword}
          onChange={onNewPassword}
          placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
          show={showPassword}
          onToggleShow={onToggleShow}
        />
        <PasswordField
          id="reset-confirm"
          label="Repite tu nueva contraseña"
          value={confirmPassword}
          onChange={onConfirmPassword}
          placeholder="Escríbela otra vez"
          show={showPassword}
        />

        <ErrorMessage text={error} />
        <InfoMessage text={info} />

        <Button type="submit" loading={busy} disabled={attemptsExceeded} className={PRIMARY_BUTTON_CLASS}>
          Cambiar contraseña
        </Button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-2 text-xs text-slate-600">
        {!recoveryVerified && <ResendCodeButton busy={resendBusy} cooldown={resendCooldown} onClick={onResend} />}
        <button type="button" onClick={onLeave} className="text-slate-500 hover:text-slate-800 hover:underline">
          Volver a iniciar sesión
        </button>
      </div>
    </AuthCard>
  )
}