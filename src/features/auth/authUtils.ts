import { errMsg } from '@/lib/errors'
import { MAX_OTP_ATTEMPTS } from './authConstants'

const DISPOSABLE_DOMAINS = new Set([
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'guerrillamail.org',
  'mailinator.com',
  '10minutemail.com',
  'throwawaymail.com',
  'getnada.com',
  'sharklasers.com',
  'dispostable.com',
  'fakeinbox.com',
  'trashmail.com',
])

export function isDisposableEmail(rawEmail: string): boolean {
  const parts = rawEmail.trim().toLowerCase().split('@')
  if (parts.length !== 2) return false
  return DISPOSABLE_DOMAINS.has(parts[1])
}

/** Mensaje cuando un código OTP falla (se usa al verificar correo y al recuperar contraseña). */
export function otpFailureMessage(otpError: { message: string }, nextAttempts: number): string {
  const restantes = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts)
  const baseMsg = /expired|invalid|token/i.test(otpError.message)
    ? 'El código es incorrecto o ya venció.'
    : errMsg(otpError)
  return restantes > 0
    ? `${baseMsg} Te quedan ${restantes} ${restantes === 1 ? 'intento' : 'intentos'}.`
    : 'Has superado el límite de intentos. Solicita un código nuevo.'
}