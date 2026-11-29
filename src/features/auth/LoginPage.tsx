import AuthView from './RegisterPage'

/**
 * La ruta /login usa la misma pantalla de autenticación que /registro
 * (inicio de sesión, registro, Google, código de verificación y recuperar contraseña),
 * para que todo viva en un solo lugar y no se desfase.
 */
export default function LoginPage() {
  return <AuthView initialTab="login" />
}