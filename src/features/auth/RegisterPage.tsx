import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { isEmail } from '@/lib/validators'
import { useAuth } from './AuthContext'
import {
  MAX_OTP_ATTEMPTS,
  MIN_PASSWORD_LENGTH,
  OTP_LENGTH,
  type AuthTab,
  type Mode,
} from './authConstants'
import { isDisposableEmail, otpFailureMessage } from './authUtils'
import AuthSidePanel from './components/AuthSidePanel'
import LoginRegisterView from './components/LoginRegisterView'
import PasswordStep from './components/PasswordStep'
import ResetStep from './components/ResetStep'
import VerifyStep from './components/VerifyStep'

interface AuthViewProps {
  initialTab?: AuthTab
}

export default function AuthView({ initialTab = 'login' }: AuthViewProps) {
  const { session, profile, loading, refresh, signOut } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const plan = params.get('plan') ?? ''

  const [mode, setMode] = useState<Mode>(initialTab)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  // Paso de verificación OTP ('signup' para correo normal, 'email' para cuentas de Google)
  const [verifyStep, setVerifyStep] = useState(false)
  const [otpType, setOtpType] = useState<'signup' | 'email'>('signup')
  const [otpCode, setOtpCode] = useState('')
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpAttempts, setOtpAttempts] = useState(0)
  const googleOtpSentFor = useRef<string | null>(null)

  // Paso obligatorio "Crea tu contraseña" (cuentas que entraron con Google/código)
  const [passwordStep, setPasswordStep] = useState(params.get('set_password') === '1')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)

  // Cuenta creada con clave temporal (lo decide el servidor, no se salta recargando)
  const mustChangePassword = Boolean(
    profile?.otp_verified &&
      (profile as { must_change_password?: boolean }).must_change_password,
  )

  // Recuperar contraseña con código enviado al correo
  const [resetStep, setResetStep] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [recoveryVerified, setRecoveryVerified] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)

  const needsGoogleOtp = Boolean(
    !loading &&
      session &&
      profile &&
      !profile.is_superadmin &&
      !profile.otp_verified &&
      !resetStep,
  )

  useEffect(() => {
    if (needsGoogleOtp) return
    setMode(initialTab)
    setError(null)
    setInfo(null)
    setVerifyStep(false)
    setOtpCode('')
    setOtpAttempts(0)
  }, [initialTab, needsGoogleOtp])

  // Si no hay sesión, no tiene sentido mostrar el paso de contraseña
  useEffect(() => {
    if (!loading && !session && passwordStep) {
      setPasswordStep(false)
    }
  }, [loading, session, passwordStep])

  // Si inició sesión con Google y aún no verificó código OTP, envía el código una vez automáticamente
  useEffect(() => {
    if (!needsGoogleOtp || !session?.user?.email) return
    const userEmail = session.user.email.trim().toLowerCase()
    setEmail(userEmail)
    setOtpType('email')
    setVerifyStep(true)

    if (googleOtpSentFor.current === userEmail) return
    googleOtpSentFor.current = userEmail

    supabase.auth
      .signInWithOtp({
        email: userEmail,
        options: { shouldCreateUser: false },
      })
      .then(({ error: otpErr }) => {
        if (otpErr) {
          setError(errMsg(otpErr))
        } else {
          setResendCooldown(60)
          setInfo(`Para mayor seguridad, enviamos un código de ${OTP_LENGTH} dígitos a ${userEmail}.`)
        }
      })
  }, [needsGoogleOtp, session])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [resendCooldown])

  // Cuando la cuenta ya está verificada se va al inicio, salvo que falte crear la contraseña
  if (
    !passwordStep &&
    !mustChangePassword &&
    !resetStep &&
    !loading &&
    session &&
    profile &&
    (profile.is_superadmin || profile.otp_verified)
  ) {
    return <Navigate to="/" replace />
  }

  function goNext() {
    const next = `/empezar${plan ? `?plan=${encodeURIComponent(plan)}` : ''}`
    navigate(next, { replace: true })
  }

  function switchTab(nextTab: AuthTab) {
    setMode(nextTab)
    setError(null)
    setInfo(null)
    setVerifyStep(false)
    setOtpCode('')
    setOtpAttempts(0)
    setShowPassword(false)
    setResetStep(false)
    setResetCode('')
    setRecoveryVerified(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!isEmail(cleanEmail)) return setError('Ingresa un correo válido.')

    if (mode === 'login') {
      if (password.length < 6) return setError('Ingresa tu contraseña.')
      setBusy(true)
      try {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (signInError) {
          if (/email not confirmed/i.test(signInError.message)) {
            await supabase.auth.resend({ type: 'signup', email: cleanEmail }).catch(() => {})
            setOtpType('signup')
            setVerifyStep(true)
            setOtpCode('')
            setOtpAttempts(0)
            setResendCooldown(60)
            setInfo('Tu correo aún no está confirmado. Te enviamos un código de verificación.')
            return
          }
          setError(
            /invalid login/i.test(signInError.message)
              ? 'Correo o contraseña incorrectos.'
              : errMsg(signInError),
          )
          return
        }
        await refresh()
        navigate('/', { replace: true })
      } catch (err) {
        setError(errMsg(err))
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        return setError('Escribe tu nombre para crear tu cuenta.')
      }
      if (isDisposableEmail(cleanEmail)) {
        return setError('No se permiten correos temporales o desechables. Usa un correo real.')
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        return setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      }
      if (!acceptTerms) {
        return setError('Para crear tu cuenta debes aceptar los Términos y la Política de privacidad.')
      }
      setBusy(true)
      try {
        const next = `/empezar${plan ? `?plan=${encodeURIComponent(plan)}` : ''}`
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: name.trim(), terms_accepted_at: new Date().toISOString() },
            emailRedirectTo: `${window.location.origin}${next}`,
          },
        })
        if (signUpError) {
          setError(errMsg(signUpError))
          return
        }

        // Solo ocurre si "Confirm email" está desactivado en Supabase (modo desarrollo)
        if (data.session) {
          try {
            await supabase.rpc('mark_my_otp_verified')
          } catch {
            // ignorar si aún no hay sesión activa
          }
          await refresh()
          navigate(next, { replace: true })
          return
        }

        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError('Ese correo ya tiene cuenta. Inicia sesión.')
          return
        }

        setOtpType('signup')
        setVerifyStep(true)
        setOtpCode('')
        setOtpAttempts(0)
        setResendCooldown(60)
        setInfo(`Te enviamos un código de ${OTP_LENGTH} dígitos a ${cleanEmail}.`)
      } catch (err) {
        setError(errMsg(err))
      } finally {
        setBusy(false)
      }
      return
    }

    // mode === 'forgot': enviamos un código al correo (sin enlace)
    setBusy(true)
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail)
      if (resetError) {
        setError(errMsg(resetError))
        return
      }
      setNewPassword('')
      setConfirmPassword('')
      setResetCode('')
      setOtpAttempts(0)
      setRecoveryVerified(false)
      setResendCooldown(60)
      setResetStep(true)
      setInfo(`Si el correo está registrado, te enviamos un código de ${OTP_LENGTH} dígitos.`)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (otpAttempts >= MAX_OTP_ATTEMPTS) {
      return setError('Has superado el límite de intentos. Solicita un código nuevo para continuar.')
    }

    const token = otpCode.replace(/\D/g, '')
    if (token.length !== OTP_LENGTH) {
      return setError(`Ingresa el código completo de ${OTP_LENGTH} dígitos que llegó a tu correo.`)
    }

    setVerifyBusy(true)
    try {
      const cleanEmail = email.trim().toLowerCase()
      const { error: otpError } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token,
        type: otpType,
      })
      if (otpError) {
        const nextAttempts = otpAttempts + 1
        setOtpAttempts(nextAttempts)
        setError(otpFailureMessage(otpError, nextAttempts))
        return
      }

      // Marca el perfil como verificado en PostgreSQL
      const { error: rpcErr } = await supabase.rpc('mark_my_otp_verified')
      if (rpcErr) {
        setError(errMsg(rpcErr))
        return
      }

      // Cuentas de Google (otpType 'email') aún no tienen contraseña: se la pedimos.
      // Importante: activar el paso ANTES de refresh(), si no, el redirect de arriba
      // manda al usuario a "/" antes de que se vea la pantalla.
      const fromGoogle = otpType === 'email'
      if (fromGoogle) {
        setNewPassword('')
        setConfirmPassword('')
        setShowPassword(false)
        setPasswordStep(true)
      }

      await refresh()

      if (!fromGoogle) goNext()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setVerifyBusy(false)
    }
  }

  async function handleSetPassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    }
    if (newPassword !== confirmPassword) {
      return setError('Las contraseñas no coinciden.')
    }

    setPasswordBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) {
        setError(errMsg(updateError))
        return
      }
      // Se recarga el perfil antes de salir, para que ya no figure la clave como temporal
      await refresh()
      setPasswordStep(false)
      if (mustChangePassword) navigate('/', { replace: true })
      else goNext()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setPasswordBusy(false)
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    const token = resetCode.replace(/\D/g, '')
    if (!recoveryVerified) {
      if (otpAttempts >= MAX_OTP_ATTEMPTS) {
        return setError('Has superado el límite de intentos. Solicita un código nuevo.')
      }
      if (token.length !== OTP_LENGTH) {
        return setError(`Ingresa el código completo de ${OTP_LENGTH} dígitos que llegó a tu correo.`)
      }
    }
    // Validamos la contraseña ANTES de usar el código, para no gastarlo por un error de formato
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    }
    if (newPassword !== confirmPassword) {
      return setError('Las contraseñas no coinciden.')
    }

    setResetBusy(true)
    try {
      const cleanEmail = email.trim().toLowerCase()

      if (!recoveryVerified) {
        const { error: otpError } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token,
          type: 'recovery',
        })
        if (otpError) {
          const nextAttempts = otpAttempts + 1
          setOtpAttempts(nextAttempts)
          setError(otpFailureMessage(otpError, nextAttempts))
          return
        }
        setRecoveryVerified(true)
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) {
        setError(errMsg(updateError))
        return
      }

      // Quien recibe el código en su correo ya demostró que es suyo
      try {
        await supabase.rpc('mark_my_otp_verified')
      } catch {
        // ignorar
      }
      await refresh()

      setResetStep(false)
      setRecoveryVerified(false)
      setResetCode('')
      setNewPassword('')
      setConfirmPassword('')
      navigate('/', { replace: true })
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setResetBusy(false)
    }
  }

  async function handleResendResetCode() {
    if (resendCooldown > 0 || resendBusy || recoveryVerified) return
    setError(null)
    setInfo(null)
    setResendBusy(true)
    try {
      const { error: resendError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
      )
      if (resendError) {
        setError(errMsg(resendError))
        return
      }
      setResetCode('')
      setOtpAttempts(0)
      setResendCooldown(60)
      setInfo('Te enviamos un nuevo código a tu correo.')
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setResendBusy(false)
    }
  }

  async function leaveResetStep() {
    // Si ya validó el código tiene una sesión abierta: la cerramos para no dejarla a medias
    if (recoveryVerified) await signOut()
    setResetStep(false)
    setResetCode('')
    setRecoveryVerified(false)
    setNewPassword('')
    setConfirmPassword('')
    setOtpAttempts(0)
    setError(null)
    setInfo(null)
  }

  async function handleResendCode() {
    if (resendCooldown > 0 || resendBusy) return
    setError(null)
    setInfo(null)
    setResendBusy(true)
    try {
      const cleanEmail = email.trim().toLowerCase()
      const { error: resendError } =
        otpType === 'email'
          ? await supabase.auth.signInWithOtp({
              email: cleanEmail,
              options: { shouldCreateUser: false },
            })
          : await supabase.auth.resend({
              type: 'signup',
              email: cleanEmail,
            })

      if (resendError) {
        setError(errMsg(resendError))
        return
      }
      setOtpCode('')
      setOtpAttempts(0)
      setResendCooldown(60)
      setInfo('Te enviamos un nuevo código de verificación a tu correo.')
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setResendBusy(false)
    }
  }

  async function handleGoogleSignIn() {
    setError(null)
    setInfo(null)
    if (mode === 'register' && !acceptTerms) {
      return setError('Para crear tu cuenta debes aceptar los Términos y la Política de privacidad.')
    }
    setGoogleBusy(true)
    try {
      const redirectTo =
        mode === 'register'
          ? `${window.location.origin}/empezar${plan ? `?plan=${encodeURIComponent(plan)}` : ''}`
          : window.location.origin

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      })
      if (oauthError) {
        setError(errMsg(oauthError))
        setGoogleBusy(false)
      }
    } catch (err) {
      setError(errMsg(err))
      setGoogleBusy(false)
    }
  }

  async function useOtherAccountFromPasswordStep() {
    await signOut()
    googleOtpSentFor.current = null
    setPasswordStep(false)
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
    setInfo(null)
  }

  async function changeEmailFromVerifyStep() {
    if (needsGoogleOtp) {
      googleOtpSentFor.current = null
      await signOut()
    }
    setVerifyStep(false)
    setOtpCode('')
    setOtpAttempts(0)
    setError(null)
    setInfo(null)
  }

  function toggleForgot() {
    setMode(mode === 'login' ? 'forgot' : 'login')
    setError(null)
    setInfo(null)
  }

  const toggleShowPassword = () => setShowPassword((prev) => !prev)
  const activeTab: AuthTab = mode === 'register' ? 'register' : 'login'

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSidePanel mode={mode} />

      {/* Columna derecha unificada */}
      <div className="relative flex flex-col justify-center bg-[#f3e8dc] px-6 py-10 sm:px-10">
        <Link
          to="/"
          className="absolute left-6 top-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900 sm:left-8 sm:top-8"
        >
          <span aria-hidden="true">←</span>
          <span>Volver al inicio</span>
        </Link>

        <div className="mx-auto mt-6 w-full max-w-md sm:mt-0">
          {(passwordStep || (mustChangePassword && !resetStep)) && session ? (
            <PasswordStep
              accountEmail={session.user.email ?? email.trim()}
              newPassword={newPassword}
              onNewPassword={setNewPassword}
              confirmPassword={confirmPassword}
              onConfirmPassword={setConfirmPassword}
              showPassword={showPassword}
              onToggleShow={toggleShowPassword}
              error={error}
              busy={passwordBusy}
              onSubmit={handleSetPassword}
              onUseOtherAccount={useOtherAccountFromPasswordStep}
            />
          ) : resetStep ? (
            <ResetStep
              email={email}
              resetCode={resetCode}
              onResetCode={setResetCode}
              recoveryVerified={recoveryVerified}
              newPassword={newPassword}
              onNewPassword={setNewPassword}
              confirmPassword={confirmPassword}
              onConfirmPassword={setConfirmPassword}
              showPassword={showPassword}
              onToggleShow={toggleShowPassword}
              error={error}
              info={info}
              busy={resetBusy}
              attemptsExceeded={!recoveryVerified && otpAttempts >= MAX_OTP_ATTEMPTS}
              resendBusy={resendBusy}
              resendCooldown={resendCooldown}
              onSubmit={handleResetPassword}
              onResend={handleResendResetCode}
              onLeave={leaveResetStep}
            />
          ) : verifyStep ? (
            <VerifyStep
              email={email}
              otpCode={otpCode}
              onOtpCode={setOtpCode}
              error={error}
              info={info}
              busy={verifyBusy}
              attemptsExceeded={otpAttempts >= MAX_OTP_ATTEMPTS}
              resendBusy={resendBusy}
              resendCooldown={resendCooldown}
              changeLabel={needsGoogleOtp ? 'Usar otra cuenta o correo' : 'Cambiar correo electrónico'}
              onSubmit={handleVerifyOtp}
              onResend={handleResendCode}
              onChange={changeEmailFromVerifyStep}
            />
          ) : (
            <LoginRegisterView
              mode={mode}
              activeTab={activeTab}
              plan={plan}
              name={name}
              onName={setName}
              email={email}
              onEmail={setEmail}
              password={password}
              onPassword={setPassword}
              showPassword={showPassword}
              onToggleShow={toggleShowPassword}
              acceptTerms={acceptTerms}
              onAcceptTerms={setAcceptTerms}
              error={error}
              info={info}
              busy={busy}
              googleBusy={googleBusy}
              onSubmit={submit}
              onSwitchTab={switchTab}
              onToggleForgot={toggleForgot}
              onGoogle={handleGoogleSignIn}
            />
          )}
        </div>
      </div>
    </div>
  )
}