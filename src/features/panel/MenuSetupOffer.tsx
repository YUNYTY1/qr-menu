import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRestaurant } from './RestaurantContext';

interface MenuSetupOfferProps {
  restaurantId?: string;
}

export function MenuSetupOffer({ restaurantId = 'default' }: MenuSetupOfferProps) {
  const navigate = useNavigate();
  const { status, publishedProducts } = useRestaurant();

  const storageKey = `tucartape_setup_offer_${restaurantId}`;
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  const isNewRestaurant = status === 'pendiente' || publishedProducts === 0;

  useEffect(() => {
    if (!isNewRestaurant) {
      setShown(false);
      setMounted(false);
      return;
    }

    const dismissed = localStorage.getItem(storageKey) === 'true';
    if (dismissed) {
      setShown(false);
      setMounted(false);
      return;
    }

    setMounted(true);
    let innerTimer: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => {
      innerTimer = setTimeout(() => setShown(true), 140);
    });

    return () => {
      cancelAnimationFrame(raf);
      if (innerTimer) clearTimeout(innerTimer);
    };
  }, [storageKey, isNewRestaurant]);

  const handleReject = () => {
    localStorage.setItem(storageKey, 'true');
    setShown(false);
    setTimeout(() => {
      setMounted(false);
    }, 260);
  };

  const handleAccept = () => {
    localStorage.setItem(storageKey, 'true');
    setShown(false);
    setTimeout(() => {
      setMounted(false);
      navigate('../plan', { state: { focusSetupOffer: true } });
    }, 180);
  };

  if (!mounted || !isNewRestaurant) return null;

  return (
    <aside
      aria-label="Oferta de configuración de carta"
      className={`fixed top-20 left-3 right-3 sm:top-6 sm:left-auto sm:right-6 z-40 max-w-sm rounded-[28px] border border-amber-300/35 bg-[#141b2d]/70 p-3.5 sm:p-4 text-left shadow-xl shadow-slate-950/25 backdrop-blur-md transition-all duration-300 ease-out ${
        shown
          ? 'translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none -translate-y-3 scale-95 opacity-0'
      }`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <div className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400/90 to-orange-500/90 text-xs font-extrabold text-white shadow-md shadow-orange-500/25">
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.92A6 6 0 0 0 6.68 8.3 4 4 0 0 0 6.5 19Z" />
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              S/ 5 · Ayuda rápida
            </span>
          </div>

          <p className="mt-1 text-xs sm:text-sm font-bold text-white leading-snug">
            ¿Deseas que armemos tu carta digital por S/ 5?
          </p>

          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200/90 leading-relaxed">
            Subimos y ordenamos tus platos y precios para dejar tu menú listo.
          </p>

          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleReject}
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white active:scale-95 transition-all"
            >
              Rechazar
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="rounded-full bg-gradient-to-r from-orange-500/95 to-amber-500/95 px-3.5 py-1 text-xs font-semibold text-white shadow-sm shadow-orange-500/30 hover:from-orange-500 hover:to-amber-500 active:scale-95 transition-all"
            >
              Aceptar
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}