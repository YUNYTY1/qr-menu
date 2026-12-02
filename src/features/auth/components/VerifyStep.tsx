import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { OTP_LENGTH } from '../authConstants'
import { MailIcon } from './AuthIcons'
import {
  AuthCard,
  CodeInput,
  ErrorMessage,
  InfoMessage,
  PRIMARY_BUTTON_CLASS,
  ResendCodeButton,
} from './AuthUi'

interface Props {
  email: string
  otpCode: string
  onOtpCode: (v: string) => void
  error: string | null
  info: string | null
  busy: boolean
  attemptsExceeded: boolean
  resendBusy: boolean
  resendCooldown: number
  changeLabel: string
  onSubmit: (e: FormEvent) => void
  onResend: () => void
  onChange: () => void
}

/** Pantalla "Verifica tu correo" con el código de 6 dígitos. */
export default function VerifyStep({
  email,
  otpCode,
  onOtpCode,
  error,
  info,
  busy,
  attemptsExceeded,
  resendBusy,
  resendCooldown,
  changeLabel,
  onSubmit,
  onResend,
  onChange,
}: Props) {
  return (
    <AuthCard
      icon={<MailIcon className="h-6 w-6" />}
      title="Verifica tu correo"
      subtitle={
        <>
          Enviamos un código de {OTP_LENGTH} dígitos a <strong>{email.trim()}</strong>. Escríbelo aquí
          para activar tu cuenta.
        </>
      }
    >
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <CodeInput id="otp-code" value={otpCode} onChange={onOtpCode} />

        <ErrorMessage text={error} />
        <InfoMessage text={info} />

        <Button type="submit" loading={busy} disabled={attemptsExceeded} className={PRIMARY_BUTTON_CLASS}>
          Confirmar e ingresar
        </Button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-2 text-xs text-slate-600">
        <ResendCodeButton busy={resendBusy} cooldown={resendCooldown} onClick={onResend} />
        <button type="button" onClick={onChange} className="text-slate-500 hover:text-slate-800 hover:underline">
          {changeLabel}
        </button>
      </div>
    </AuthCard>
  )
}