import { Link } from 'react-router-dom'

// ✏️ Datos que se muestran en la página. Actualiza la fecha si cambias el texto.
const RESPONSABLE = 'Matías Huamani (UNDERTY)'
const CORREO = 'grupounderty@gmail.com'
const ACTUALIZADO = '1 de diciembre de 2026'

type Section = { title: string; text?: string[]; items?: string[] }

const SECTIONS: Section[] = [
  {
    title: '1. El servicio',
    text: [
      `TuCartaPe, a cargo de ${RESPONSABLE}, permite a restaurantes crear una carta digital con código QR y recibir pedidos por WhatsApp. Al crear una cuenta o usar el servicio aceptas estos términos y la Política de privacidad.`,
    ],
  },
  {
    title: '2. Tu cuenta',
    items: [
      'Debes dar un correo real y verificarlo con el código que te enviamos.',
      'Eres responsable de la actividad de tu cuenta y de cuidar tu contraseña. Si te creamos un acceso con clave temporal, debes cambiarla al entrar.',
      'Puedes usar tu cuenta desde varios dispositivos. No la compartas con personas ajenas a tu negocio.',
    ],
  },
  {
    title: '3. Planes, prueba y precios',
    items: [
      'Los planes, sus límites y sus precios vigentes se muestran en la sección "Mi plan". Los precios pueden cambiar; el cambio aplica a los pagos que se hagan después de publicarse.',
      'Al crear tu restaurante puedes tener un período de prueba, cuya duración se indica al registrarte.',
      'La carta se publica solo mientras tu plan o prueba estén vigentes.',
    ],
  },
  {
    title: '4. Cómo se paga',
    items: [
      'El pago es manual: Yape, Plin o transferencia, y subes la captura del comprobante en la sección "Mi plan".',
      'Tu plan se activa o renueva cuando revisamos y confirmamos el pago. Si no coincide con lo solicitado, podemos rechazarlo e indicarte el motivo.',
      'Solo puede haber un pago de plan en revisión a la vez. Con el plan activo puedes renovar cuando falten 3 días o menos para su vencimiento.',
      'La mejora a un plan superior se paga por la diferencia de precio y no cambia la fecha de vencimiento.',
    ],
  },
  {
    title: '5. Configuración de carta (opcional)',
    text: [
      'Por un cargo adicional (indicado en "Mi plan"), nosotros subimos y ordenamos tus productos, categorías y precios. Puedes pedirlo junto con el plan o por separado. Para que lo hagamos necesitamos que nos envíes la información de tu carta, y tú eres responsable de que sea correcta.',
    ],
  },
  {
    title: '6. Reembolsos',
    items: [
      'Los pagos de planes no se reembolsan, salvo que haya habido un error (por ejemplo, un cobro duplicado o un monto equivocado). En ese caso devolvemos lo cobrado de más o por error.',
      'Si pagaste la configuración de carta y no la realizamos, te devolvemos ese monto.',
      'No hay reembolsos por mal uso del servicio ni por la suspensión de una cuenta que incumplió estos términos.',
      `Para pedir una revisión, escribe a ${CORREO} con el comprobante y una descripción.`,
    ],
  },
  {
    title: '7. Si no renuevas',
    text: [
      'Si tu plan vence y no renuevas, tu carta deja de mostrarse al público y no se reciben pedidos desde ella. Conservamos tus datos y puedes seguir entrando a tu panel. Al renovar, tu carta vuelve a estar disponible.',
    ],
  },
  {
    title: '8. Uso aceptable',
    items: [
      'No uses el servicio para actividades ilegales, para publicar contenido que no te pertenezca o que infrinja derechos de terceros, ni para engañar a tus clientes.',
      'No intentes acceder a datos de otros restaurantes, saturar el servicio ni evadir sus límites.',
      'Podemos suspender o cerrar cuentas que incumplan estos términos.',
    ],
  },
  {
    title: '9. Tus clientes y sus datos',
    text: [
      'Cuando un cliente hace un pedido, sus datos se envían a tu restaurante. Tú decides cómo atender ese pedido y eres responsable de usar esos datos solo para ello y de informar a tus clientes como corresponda. TuCartaPe los almacena para prestarte el servicio, como explica la Política de privacidad.',
      'Tu restaurante es responsable de los precios, productos, imágenes y datos que publica, y de la entrega y la calidad de lo que vende. TuCartaPe no participa en la venta entre tú y tu cliente.',
    ],
  },
  {
    title: '10. Contenido y propiedad',
    text: [
      'Tu carta, tu logo y tus imágenes siguen siendo tuyos. Nos autorizas a mostrarlos y procesarlos para prestarte el servicio. TuCartaPe, su diseño y su código pertenecen a sus titulares y no puedes copiarlos.',
    ],
  },
  {
    title: '11. Disponibilidad y límites',
    text: [
      'Procuramos que el servicio funcione siempre, pero puede haber interrupciones por mantenimiento o por fallas de terceros (internet, Supabase, WhatsApp, Google). Los precios y totales mostrados en un pedido son estimados. No respondemos por pérdidas indirectas, como ventas no realizadas, en la medida que la ley lo permita.',
    ],
  },
  {
    title: '12. Cambios y ley aplicable',
    text: [
      'Podemos actualizar estos términos y publicaremos aquí la nueva versión con su fecha. Si sigues usando el servicio después, se entiende que la aceptas. Estos términos se rigen por las leyes de la República del Perú.',
      `Dudas o reclamos: ${CORREO}.`,
    ],
  },
]

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-white px-5 py-10 text-slate-800">
      <div className="mx-auto max-w-2xl">
        <Link to="/" className="text-sm font-medium text-orange-700 hover:underline">
          ← Volver al inicio
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold text-slate-900">Términos y condiciones</h1>
        <p className="mt-1 text-sm text-slate-500">TuCartaPe · Actualizados el {ACTUALIZADO}</p>

        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-bold text-slate-900">{s.title}</h2>
            {s.text?.map((p) => (
              <p key={p} className="mt-2 text-sm leading-relaxed">{p}</p>
            ))}
            {s.items && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <p className="mt-10 text-sm">
          Consulta también la{' '}
          <Link to="/privacidad" className="font-medium text-orange-700 hover:underline">
            Política de privacidad
          </Link>
          .
        </p>
      </div>
    </main>
  )
}