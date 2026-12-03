import { useState, useEffect } from 'react';
import { useRestaurant } from './RestaurantContext';

export type GuideSection =
  | 'products'
  | 'categories'
  | 'promotions'
  | 'theme'
  | 'qr'
  | 'orders'
  | 'stats'
  | 'info'
  | 'plan';

interface GuideContent {
  title: string;
  description: string;
}

const SECTION_GUIDES: Record<GuideSection, GuideContent> = {
  products: {
    title: 'Gestiona tus platos y bebidas',
    description:
      'Agrega, edita o marca agotados. Si tienes tu carta en foto o PDF, usa "Importar con IA" arriba a la derecha.',
  },
  categories: {
    title: 'Organiza tu carta por secciones',
    description:
      'Crea categorías como Entradas, Platos de fondo o Bebidas y ordénalas a tu gusto.',
  },
  promotions: {
    title: 'Atrae más pedidos con promos',
    description:
      'Arma combos o platos del día con horarios para destacarlos arriba de tu carta.',
  },
  theme: {
    title: 'Personaliza el diseño del menú',
    description:
      'Sube tu logo, elige tus colores y ajusta la vista de tus productos para que combine con tu local.',
  },
  qr: {
    title: 'Descarga e imprime tu QR',
    description:
      'Lleva directo a tu carta digital. Si luego cambias precios o platos, el QR sigue siendo el mismo.',
  },
  orders: {
    title: 'Controla tus pedidos en vivo',
    description:
      'Aquí llegan los pedidos desde tu carta. Confirma pagos, cambia estados y revisa entregas.',
  },
  stats: {
    title: 'Mide el rendimiento del local',
    description:
      'Revisa pedidos, visitas y los productos más consultados para tomar mejores decisiones.',
  },
  info: {
    title: 'Datos de tu restaurante',
    description:
      'Mantén al día horarios, WhatsApp para pedidos, tu pin de verificación del delivery, dirección y sucursales.',
  },
  plan: {
    title: 'Administra tu suscripción',
    description:
      'Revisa los límites de tu plan actual o mejóralo cuando tu negocio lo necesite.',
  },
};

interface SectionGuideProps {
  section: GuideSection;
  restaurantId?: string;
}

export function SectionGuide({ section, restaurantId = 'default' }: SectionGuideProps) {
  const { status, publishedProducts } = useRestaurant();
  const storageKey = `tucartape_guide_${restaurantId}_${section}`;

  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  const isNewRestaurant = status === 'pendiente' || publishedProducts === 0;

  useEffect(() => {
    if (!isNewRestaurant) {
      setShown(false);
      setMounted(false);
      return;
    }

    const isDismissed = localStorage.getItem(storageKey) === 'true';
    if (isDismissed) {
      setShown(false);
      setMounted(false);
      return;
    }

    setMounted(true);
    const raf = requestAnimationFrame(() => {
      const timer = setTimeout(() => setShown(true), 60);
      return () => clearTimeout(timer);
    });

    return () => cancelAnimationFrame(raf);
  }, [storageKey, isNewRestaurant]);

  const handleDismiss = () => {
    localStorage.setItem(storageKey, 'true');
    setShown(false);
    setTimeout(() => {
      setMounted(false);
    }, 260);
  };

  if (!mounted || !isNewRestaurant) return null;

  const guide = SECTION_GUIDES[section];

  return (
    <aside
      aria-label="Guía rápida de la sección"
      className={`fixed bottom-20 left-3 right-20 sm:left-auto sm:right-24 sm:bottom-6 z-40 max-w-sm rounded-2xl border border-orange-400/50 bg-[#141b2d]/95 p-3.5 sm:p-4 text-left shadow-2xl shadow-orange-950/40 backdrop-blur-md transition-all duration-300 ease-out ${
        shown
          ? 'translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none translate-y-4 scale-95 opacity-0'
      }`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <div className="relative mt-0.5 flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-orange-500/30">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-xl bg-orange-400 opacity-30" />
          <span className="relative">?</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
              Tip rápido
            </span>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Cerrar consejo"
              className="rounded-md p-0.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>

          <p className="mt-0.5 text-xs sm:text-sm font-bold text-white leading-snug">
            {guide.title}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
            {guide.description}
          </p>

          <div className="mt-2.5 sm:mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 px-3 py-1 text-xs font-semibold text-white shadow-sm shadow-orange-500/25 hover:from-orange-600 hover:to-amber-600 active:scale-95 transition-all"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}