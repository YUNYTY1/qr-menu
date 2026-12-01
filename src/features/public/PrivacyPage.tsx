import { Link } from 'react-router-dom'

// ✏️ Datos que se muestran en la página. Actualiza la fecha si cambias el texto.
const RESPONSABLE = 'Matías Huamani (UNDERTY)'
const CORREO = 'grupounderty@gmail.com'
const CIUDAD = 'Lima, Perú'
const ACTUALIZADO = '1 de diciembre de 2026'

type Section = { title: string; text?: string[]; items?: string[] }

const SECTIONS: Section[] = [
  {
    title: '1. Quién es el responsable',
    text: [
      `TuCartaPe es un servicio de cartas digitales con código QR y pedidos por WhatsApp, a cargo de ${RESPONSABLE}, en ${CIUDAD}. Contacto: ${CORREO}.`,
      'Los datos que un cliente envía al hacer un pedido se usan para que el restaurante elegido lo atienda. TuCartaPe los almacena y procesa para prestar ese servicio al restaurante.',
    ],
  },
  {
    title: '2. Qué datos tratamos',
    items: [
      'Dueños y personal de restaurantes: nombre, correo, datos de acceso (la contraseña se guarda cifrada) y datos de su cuenta de Google si inician sesión con ella.',
      'Restaurantes: nombre, dirección, teléfono, WhatsApp, horarios, redes sociales, ubicación, carta, precios e imágenes.',
      'Pagos del servicio: plan, montos, notas y la imagen del comprobante que se sube.',
      'Clientes que hacen un pedido: nombre, celular, dirección, referencia, ubicación GPS (cuando se pide delivery), productos, forma de pago y notas.',
      'Uso de las cartas: registro de visitas a la carta, categorías, productos y sucursales para las estadísticas del restaurante.',
    ],
  },
  {
    title: '3. Para qué los usamos',
    items: [
      'Crear y proteger las cuentas, incluidos los códigos de verificación enviados por correo.',
      'Mostrar la carta digital y registrar y entregar los pedidos.',
      'Revisar pagos y administrar los planes.',
      'Mostrar estadísticas al restaurante, prevenir abusos y atender consultas.',
    ],
  },
  {
    title: '4. Datos obligatorios',
    text: [
      'Los datos que cada formulario exige son necesarios para crear la cuenta o atender el pedido. Si no se proporcionan, no es posible completar esa operación. Los datos marcados como opcionales pueden omitirse.',
    ],
  },
  {
    title: '5. Con quién se comparten',
    text: [
      'No vendemos datos personales. Se comparten con el restaurante al que se hace el pedido y con los proveedores necesarios para que el servicio funcione, que pueden procesarlos fuera del Perú:',
    ],
    items: [
      'Supabase: base de datos, inicio de sesión y almacenamiento de archivos.',
      'Google: inicio de sesión con Google, enlaces de Google Maps e importación de cartas con Google Gemini.',
      'WhatsApp (Meta): el pedido se envía al restaurante cuando el cliente manda el mensaje.',
    ],
  },
  {
    title: '6. Importación de cartas con inteligencia artificial',
    text: [
      'Cuando un restaurante usa la importación con IA, las imágenes o documentos que sube se envían a Google Gemini para leer los productos y precios. Google trata ese contenido según sus propias condiciones; en las modalidades gratuitas de su servicio puede usarlo para mejorar sus productos y puede ser revisado por personas.',
      'Por eso, sube únicamente tu carta y no incluyas documentos de identidad, datos de clientes ni otra información personal o confidencial.',
    ],
  },
  {
    title: '7. Enlace del ticket del pedido',
    text: [
      'Cada pedido tiene un enlace que muestra sus datos sin iniciar sesión, para que el restaurante pueda abrirlo desde WhatsApp. El enlace deja de mostrar el ticket a los 7 días. Mientras esté disponible, cualquier persona que lo tenga puede verlo, así que no debe compartirse.',
    ],
  },
  {
    title: '8. Cuánto tiempo se conservan',
    text: [
      'Que el enlace del ticket deje de funcionar no borra el pedido. Los datos se conservan mientras sean necesarios para prestar el servicio y cumplir obligaciones legales, o hasta que se solicite su eliminación cuando corresponda.',
    ],
  },
  {
    title: '9. Almacenamiento en tu navegador',
    text: [
      'La aplicación guarda información en tu navegador para mantener la sesión iniciada y recordar preferencias de funcionamiento.',
    ],
  },
  {
    title: '10. Tus derechos',
    text: [
      `Puedes pedir información, acceso, rectificación, cancelación u oposición sobre tus datos, o retirar tu consentimiento, escribiendo a ${CORREO}. Indica tu nombre, qué solicitas y un medio de contacto; podremos pedirte que acredites tu identidad. Responderemos en los plazos que establece la Ley N.° 29733, Ley de Protección de Datos Personales, y su reglamento.`,
      'Si consideras que tu solicitud no fue atendida, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.',
    ],
  },
  {
    title: '11. Cambios en esta política',
    text: ['Si cambiamos esta política, publicaremos aquí la nueva versión con su fecha de actualización.'],
  },
]

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-white px-5 py-10 text-slate-800">
      <div className="mx-auto max-w-2xl">
        <Link to="/" className="text-sm font-medium text-orange-700 hover:underline">
          ← Volver al inicio
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold text-slate-900">Política de privacidad</h1>
        <p className="mt-1 text-sm text-slate-500">TuCartaPe · Actualizada el {ACTUALIZADO}</p>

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
      </div>
    </main>
  )
}