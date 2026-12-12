import { useEffect, useMemo, useState } from 'react'
import type { Branch, Product, Promotion, PublicMenuData } from '@/types'
import { loadFont, themeVars } from '@/lib/theme'
import { money } from '@/lib/format'
import { prettyTitle } from '@/lib/text'
import { whatsappUrl } from '@/lib/wa'
import { supabase } from '@/lib/supabase'
import { isOpenNow } from '@/lib/schedule'
import { mapsUrlFor } from '@/lib/maps'
import Icon from '@/components/ui/Icon'
import { CartProvider, useCart } from './cart'
import { CartSheet, PRINCIPAL_BRANCH_ID } from './CartSheet'
import { InfoSheet, ProductSheet, PromotionSheet } from './MenuSheets'
import { FAV, Ico, isProductAvailable, norm, SOCIALS, socialUrl } from './menuHelpers'
import { ProductCard } from './ProductCard'
import { MenuEffects, type MenuEffect } from './MenuEffects'

interface Props { data: PublicMenuData; slug: string; preview?: boolean }

/** Vista del menú público. Se reutiliza en la vista previa del panel (preview = true). */
export default function MenuView({ data, slug, preview = false }: Props) {
  useEffect(() => { loadFont(data.theme.font) }, [data.theme.font])
  const vars = useMemo(() => themeVars(data.theme), [data.theme])
  const effect = (data.theme as { menu_effect?: MenuEffect | null }).menu_effect

  return (
    <CartProvider storageKey={preview ? undefined : `underty-cart-${slug}`}>
      {/* En escritorio el menú se muestra como una tarjeta centrada sobre un fondo neutro; en celular ocupa todo el ancho */}
      <div className={preview ? 'relative min-h-full' : 'relative min-h-full sm:min-h-screen sm:bg-stone-200 sm:px-4 sm:py-6'}>
        <div style={vars} className={`relative min-h-full text-[var(--text)] ${preview ? '' : 'mx-auto sm:min-h-0 sm:max-w-3xl sm:overflow-clip sm:rounded-[2rem] sm:shadow-2xl'}`}>
          <MenuEffects effect={effect} />
          <Inner data={data} slug={slug} preview={preview} />
        </div>
      </div>
    </CartProvider>
  )
}

function track(slug: string, args: { category?: string; product?: string; branch?: string }) {
  supabase.rpc('track_visit', { p_slug: slug, p_category: args.category ?? null, p_product: args.product ?? null, p_branch: args.branch ?? null })
    .then(() => { }, () => { })
}

function Inner({ data, slug, preview }: Props) {
  const { restaurant: r, theme, branches, categories, products, promotions, max_branches } = data
  const visibleBranches = useMemo(() => {
    if (max_branches === 0) return []
    if (typeof max_branches === 'number' && max_branches > 0) return branches.slice(0, max_branches)
    return branches
  }, [branches, max_branches])

  // El local principal (el del restaurante) es siempre la sucursal 1; las adicionales van después.
  // Solo se arma la lista cuando existe al menos una sucursal adicional visible.
  const allBranches = useMemo<Branch[]>(() => {
    if (visibleBranches.length === 0) return []
    const principal = {
      id: PRINCIPAL_BRANCH_ID,
      restaurant_id: r.id,
      name: r.name,
      address: r.address ?? null,
      map_location: r.map_location ?? null,
      phone: r.phone ?? null,
      whatsapp: r.whatsapp ?? null,
      image_url: r.logo_url ?? null,
      is_active: true,
      created_at: '',
    } as unknown as Branch
    return [principal, ...visibleBranches]
  }, [r, visibleBranches])

  const cart = useCart()
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const [selectedPromo, setSelectedPromo] = useState<Promotion | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [closedToast, setClosedToast] = useState(false)
  const [query, setQuery] = useState('')
  const [branchId, setBranchId] = useState<string | null>(allBranches[0]?.id ?? null)
  const favKey = `underty-fav-${slug}`
  const [favs, setFavs] = useState<string[]>(() => {
    if (preview) return []
    try {
      const v = JSON.parse(localStorage.getItem(favKey) ?? '[]')
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
    } catch { return [] }
  })
  const cur = r.currency || 'S/'
  const deliveryEnabled = r.delivery_enabled ?? true
  const pickupEnabled = r.pickup_enabled ?? true
  const orderingEnabled = deliveryEnabled || pickupEnabled
  const rs = (base: string, wide: string) => (preview ? base : `${base} ${wide}`)

  useEffect(() => { if (!preview) cart.sync(products, promotions) }, [products, promotions]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!orderingEnabled) setCartOpen(false)
  }, [orderingEnabled])
  useEffect(() => {
    if (preview) return
    try { localStorage.setItem(favKey, JSON.stringify(favs)) } catch { /* sin almacenamiento */ }
  }, [favs, favKey, preview])
  useEffect(() => { if (activeCat === FAV && favs.length === 0) setActiveCat(null) }, [activeCat, favs.length])
  useEffect(() => {
    if (!searchOpen) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSearchOpen(false); setQuery('') } }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [searchOpen])

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(t)
  }, [])
  const openNow = isOpenNow(r.schedule, r.timezone, now)
  const subtitle = [r.cuisine, r.city].filter(Boolean).join(' · ')
  const closed = openNow === false
  function notifyClosed() { setClosedToast(true) }
  useEffect(() => {
    if (!closedToast) return
    const t = setTimeout(() => setClosedToast(false), 3500)
    return () => clearTimeout(t)
  }, [closedToast])

  const cats = categories.filter((c) => products.some((p) => p.category_id === c.id))
  const branch: Branch | undefined = allBranches.find((b) => b.id === branchId) ?? allBranches[0]
  // Id real en la base de datos: la principal no es una fila de "branches", así que no tiene id
  const realBranchId = branch && branch.id !== PRINCIPAL_BRANCH_ID ? branch.id : undefined
  const contact = branch?.whatsapp || r.whatsapp
  const address = branch?.address || r.address
  const mapLocation = branch?.map_location || (branch?.address ? null : r.map_location)
  const mapsHref = mapsUrlFor(mapLocation, address, r.city)

  const q = norm(query.trim())
  const sections: { key: string; title: string; items: Product[] }[] = q
    ? [{ key: 'q', title: 'Resultados', items: products.filter((p) => norm(`${p.name} ${p.description ?? ''}`).includes(q)) }]
    : activeCat === FAV
      ? [{ key: 'fav', title: 'Favoritos', items: products.filter((p) => favs.includes(p.id)) }]
      : cats.filter((c) => !activeCat || c.id === activeCat)
        .map((c) => ({ key: c.id, title: prettyTitle(c.name), items: products.filter((p) => p.category_id === c.id) }))
  const noResults = sections.every((s) => s.items.length === 0)
  const promoBanners = promotions.filter((p) => !!p.image_url)

  function chooseCat(id: string | null) {
    setActiveCat(id)
    if (id && id !== FAV && !preview) track(slug, { category: id })
  }
  function chooseBranch(id: string) {
    setBranchId(id)
    if (!preview && id !== PRINCIPAL_BRANCH_ID) track(slug, { branch: id })
  }
  function openProduct(p: Product) {
    if (preview) return
    setSelected(p)
    track(slug, { product: p.id })
  }
  function toggleFav(id: string) {
    if (preview) return
    setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
  }
  function toggleSearch() {
    if (preview) return
    if (searchOpen) { setSearchOpen(false); setQuery('') } else setSearchOpen(true)
  }

  const gridCls = (() => {
    switch (theme.layout) {
      case 'lista': return 'flex flex-col gap-3'
      case 'texto': return 'flex flex-col gap-2'
      case 'cuadricula': return `grid grid-cols-2 gap-3 ${preview ? '' : 'sm:grid-cols-3'}`
      case 'compacta': return `grid grid-cols-3 gap-2.5 ${preview ? '' : 'sm:grid-cols-4'}`
      case 'simple': return 'grid grid-cols-2 gap-4'
      case 'carrusel': return 'no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 pt-1 pr-1'
      case 'grande': return `grid grid-cols-1 gap-5 ${preview ? '' : 'md:grid-cols-2'}`
      default: return `grid grid-cols-1 gap-4 ${preview ? '' : 'md:grid-cols-2'}`
    }
  })()

  const roundBtn = 'relative flex h-10 w-10 items-center justify-center rounded-2xl bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/55 active:scale-90'
  const adaptiveSearchBtn =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--card-border)] bg-[var(--surface)] text-[var(--card-text)] shadow-sm transition hover:border-[var(--primary)] active:scale-95'
  const bubble = rs('h-16 w-16', 'sm:h-[72px] sm:w-[72px]')

  return (
    <div className="relative pb-6">
      {/* Portada */}
      <header>
        <div className="mx-auto max-w-4xl">
          <div className={`relative overflow-hidden bg-[var(--primary)] ${rs('h-44', 'sm:h-60')}`}>
            {r.cover_url && <img src={r.cover_url} alt="" className="h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/30" />
            {orderingEnabled && (
              <div className="absolute right-3 top-3 flex gap-2">
                <button type="button" onClick={() => { if (preview) return; if (closed) notifyClosed(); else setCartOpen(true) }} aria-label="Ver pedido" className={roundBtn}>
                  <Icon name="cart" />
                  {!preview && cart.count > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--btn)] px-1 text-[10px] font-bold text-[var(--on-btn)]">{cart.count}</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tarjeta del local */}
        <div className={`relative mx-auto max-w-4xl px-4 ${rs('-mt-8', 'sm:-mt-12')}`}>
          <div className="rounded-3xl bg-[var(--info-card-bg)] p-4 text-[var(--info-card-text)] shadow-xl">
            <div className="flex items-center gap-3.5">
              <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--secondary)] text-3xl font-bold text-[var(--primary)] ${rs('h-16 w-16', 'sm:h-24 sm:w-24')}`}
                style={{ boxShadow: '0 12px 24px -12px var(--primary)' }}>
                {r.logo_url ? <img src={r.logo_url} alt={`Logo de ${r.name}`} className="h-full w-full object-cover" /> : r.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h1 className={`min-w-0 break-words font-extrabold leading-tight ${rs('text-xl', 'sm:text-2xl')}`}>{r.name}</h1>
                  {openNow !== null && (
                    <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${openNow ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${openNow ? 'bg-emerald-600' : 'bg-red-600'}`} />{openNow ? 'Abierto' : 'Cerrado'}
                    </span>
                  )}
                </div>
                {subtitle && <p className="mt-0.5 text-sm text-[var(--info-card-muted)]">{subtitle}</p>}
              </div>
            </div>

            {(address || r.hours.length > 0) && (
              <div className="mt-3.5 space-y-1.5 text-sm text-[var(--info-card-muted)]">
                {address && (
                  <a href={preview ? undefined : mapsHref} target="_blank" rel="noreferrer" aria-label="Ver ubicación en el mapa"
                    className="flex items-start gap-2 transition hover:text-[var(--primary)] active:opacity-70">
                    <Icon name="location" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                    <span className="min-w-0">
                      {address}
                      <Icon name="external" className="ml-1 inline h-3.5 w-3.5 align-[-2px] opacity-60" />
                    </span>
                  </a>
                )}
                {r.hours.map((h, i) => (
                  <p key={i} className="flex items-start gap-2"><Ico n="clock" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" /><span><span className="font-semibold text-[var(--info-card-text)]">{h.label}:</span> {h.value}</span></p>
                ))}
              </div>
            )}

            {SOCIALS.some((s) => r.socials?.[s.k]) && (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {SOCIALS.map((s) => r.socials?.[s.k] && (
                  <a key={s.k} href={preview ? undefined : socialUrl(r.socials[s.k]!)} target="_blank" rel="noreferrer" aria-label={s.label}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--info-card-border)] text-[var(--info-card-muted)] transition hover:scale-105 hover:text-[var(--primary)]">
                    <Ico n={s.icon} className="h-[18px] w-[18px]" />
                  </a>
                ))}
              </div>
            )}

            {r.description && (
              <p className="mt-3.5 line-clamp-2 border-t border-[var(--info-card-border)] pt-3 text-sm leading-snug text-[var(--info-card-muted)]">{r.description}</p>
            )}
          </div>
        </div>

        {/* Acciones */}
        <div className="mx-auto mt-4 flex max-w-4xl items-center justify-between gap-3 px-5">
          {r.delivery_time ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-[var(--muted)]">
              <Ico n="clock" className="h-4 w-4 shrink-0" /><span className="truncate">{r.delivery_time}</span>
            </span>
          ) : <span />}
          <div className="flex shrink-0 items-center gap-2">
            {contact && (
              <a href={preview ? undefined : whatsappUrl(contact, `Hola, quisiera consultar en ${r.name}`)} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--btn)] text-[var(--on-btn)] shadow-[0_8px_16px_-8px_var(--btn)] transition active:scale-90">
                <Icon name="whatsapp" className="h-6 w-6" />
              </a>
            )}
            <button type="button" onClick={() => !preview && setInfoOpen(true)} aria-label="Información del local"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] transition hover:text-[var(--text)] active:scale-90">
              <Ico n="info" />
            </button>
          </div>
        </div>

        {closed && (
          <div role="status" className="mx-auto mt-4 max-w-4xl px-4">
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <Ico n="clock" className="mt-0.5 h-4 w-4 shrink-0" />
              <p><span className="font-semibold">Cerrado por ahora.</span> Puedes ver la carta y escribirnos por WhatsApp; los pedidos se habilitan cuando abramos.</p>
            </div>
          </div>
        )}

        {allBranches.length > 1 && (
          <div className="mx-auto mt-5 max-w-4xl px-4">
            <div className="rounded-3xl border border-[var(--card-border)] bg-[var(--surface)] p-4 text-[var(--card-text)] shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--card-muted)]">
                  <Icon name="location" className="h-4 w-4 text-[var(--primary)]" />
                  Elige tu sucursal
                </span>
                <span className="rounded-full bg-[var(--secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--card-muted)]">
                  {allBranches.length} locales
                </span>
              </div>

              <div role="group" aria-label="Sucursales" className="no-scrollbar -mx-2 flex gap-2.5 overflow-x-auto px-2 pb-1 pt-2">
                {allBranches.map((b) => {
                  const selectedBranch = b.id === branch?.id
                  const isMain = b.id === PRINCIPAL_BRANCH_ID
                  const thumb = b.image_url || r.logo_url
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => chooseBranch(b.id)}
                      aria-pressed={selectedBranch}
                      className={`relative flex min-w-[190px] max-w-[250px] shrink-0 items-center gap-3 rounded-2xl border-2 p-2.5 pr-4 text-left transition active:scale-[0.98] ${
                        selectedBranch
                          ? 'border-[var(--primary)] bg-[var(--primary)]/10 shadow-sm'
                          : 'border-[var(--card-border)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--secondary)] text-sm font-bold text-[var(--primary)]">
                        {thumb ? (
                          <img src={thumb} alt={b.name} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          b.name.charAt(0).toUpperCase()
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{b.name}</span>
                        {isMain ? (
                          <span className="mt-0.5 inline-block rounded-full bg-[var(--primary)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--on-primary)]">
                            Principal
                          </span>
                        ) : (
                          <span className="mt-0.5 block truncate text-[11px] text-[var(--card-muted)]">{b.address || 'Sucursal'}</span>
                        )}
                      </span>
                      {selectedBranch && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--on-primary)] shadow">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                            <path d="m5 12.5 4.5 4.5L19 7.5" />
                          </svg>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              {branch?.address && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[var(--secondary)]/50 px-3.5 py-2.5 text-xs">
                  <span className="flex min-w-0 items-center gap-2 text-[var(--card-muted)]">
                    <Icon name="location" className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider">Estás viendo</span>
                      <span className="block truncate text-sm font-semibold text-[var(--card-text)]">{branch.name} · {branch.address}</span>
                    </span>
                  </span>
                  <a
                    href={preview ? undefined : mapsUrlFor(branch.map_location || null, branch.address, r.city)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--primary)] px-3 py-1.5 text-[11px] font-bold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-[var(--on-primary)]"
                  >
                    Cómo llegar
                    <Icon name="external" className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Promociones */}
      {!q && promoBanners.length > 0 && (
        <section className="mx-auto mt-6 max-w-4xl px-4" aria-label="Promociones">
          {theme.show_promotions_title && (
            <h2 className="mb-3 flex items-baseline gap-2 text-lg font-extrabold uppercase tracking-wider text-[var(--text)]">
              Promociones<span className="text-xs font-semibold text-[var(--muted)]">({promoBanners.length})</span>
            </h2>
          )}
          {promoBanners.length === 1 ? (
            <button
              type="button"
              onClick={() => { if (!preview) setSelectedPromo(promoBanners[0]) }}
              aria-label={`Ampliar promoción ${promoBanners[0].title}`}
              className="relative block w-full overflow-hidden rounded-3xl bg-[var(--secondary)] shadow-md transition active:scale-[0.98]"
            >
              <img
                src={promoBanners[0].image_url!}
                alt={promoBanners[0].title}
                loading="lazy"
                decoding="async"
                className={`w-full object-cover ${rs('h-40', 'sm:h-44')}`}
              />
            </button>
          ) : (
            <div className="no-scrollbar overflow-x-auto pb-1">
              <div className="promo-marquee-track gap-3">
                {[...promoBanners, ...promoBanners].map((p, idx) => (
                  <button
                    key={`${p.id}-${idx}`}
                    type="button"
                    onClick={() => { if (!preview) setSelectedPromo(p) }}
                    aria-label={`Ampliar promoción ${p.title}`}
                    className={`relative shrink-0 overflow-hidden rounded-3xl bg-[var(--secondary)] shadow-md transition active:scale-[0.98] ${rs('w-72', 'sm:w-80')}`}
                  >
                    <img
                      src={p.image_url!}
                      alt={p.title}
                      loading="lazy"
                      decoding="async"
                      className={`w-full object-cover ${rs('h-40', 'sm:h-44')}`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Buscador más abajo (justo antes de categorías y carta) */}
      <div className="mx-auto mt-5 max-w-4xl px-4">
        {searchOpen ? (
          <div className="anim-pop-in relative">
            <Ico n="search" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--card-text)]/70" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar plato o bebida…"
              aria-label="Buscar en la carta"
              className="h-12 w-full rounded-full border border-[var(--card-border)] bg-[var(--surface)] pl-12 pr-12 text-sm text-[var(--card-text)] shadow-sm outline-none placeholder:text-[var(--card-muted)] focus:border-[var(--primary)]"
            />
            <button
              type="button"
              onClick={toggleSearch}
              aria-label="Cerrar búsqueda"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--card-text)]/75 hover:bg-[var(--secondary)] hover:text-[var(--card-text)]"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--card-text)] shadow-sm">
            <button
              type="button"
              onClick={toggleSearch}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              aria-label="Abrir buscador de la carta"
            >
              <span className={adaptiveSearchBtn}>
                <Ico n="search" className="h-5 w-5" />
              </span>
              <span className="truncate text-sm text-[var(--card-muted)]">
                Buscar un producto.....
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Categorías */}
      {!q && cats.length > 0 && (
        <nav className="mx-auto mt-2 max-w-4xl" aria-label="Categorías">
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 py-4">
            {[{ id: null as string | null, name: 'Todo', image_url: null as string | null }, ...cats, ...(favs.length > 0 && !preview ? [{ id: FAV, name: 'Favoritos', image_url: null as string | null }] : [])].map((c) => {
              const active = activeCat === c.id
              return (
                <button key={c.id ?? 'all'} type="button" onClick={() => chooseCat(c.id)} aria-pressed={active}
                  className={`group flex shrink-0 flex-col items-center gap-2 ${rs('w-20', 'sm:w-24')}`}>
                  <span className={`flex items-center justify-center overflow-hidden rounded-full bg-[var(--secondary)] text-xl font-bold text-[var(--primary)] transition duration-300 ${bubble} ${active ? 'scale-110 shadow-[0_10px_20px_-8px_var(--primary)] ring-[3px] ring-[color:var(--primary)] ring-offset-2 ring-offset-[color:var(--bg)]' : 'ring-1 ring-[color:var(--border)] group-hover:scale-105'}`}
                    style={c.id === null ? { background: 'linear-gradient(135deg, var(--primary), var(--btn))', color: 'var(--on-primary)' } : undefined}>
                    {c.id === null ? <Ico n="grid" className="h-6 w-6" />
                      : c.id === FAV ? <Ico n="heart" className="h-6 w-6" fill />
                        : c.image_url ? <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                          : prettyTitle(c.name).charAt(0)}
                  </span>
                  <span className={`line-clamp-2 text-center text-[11px] leading-tight ${active ? 'font-bold text-[var(--primary)]' : 'font-medium uppercase tracking-wide text-[var(--muted)]'}`}>{prettyTitle(c.name)}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Productos */}
      <main className="mx-auto max-w-4xl px-4">
        {cats.length === 0 && <p className="py-16 text-center text-sm text-[var(--muted)]">Pronto publicaremos nuestra carta.</p>}
        {cats.length > 0 && noResults && (
          <p className="py-16 text-center text-sm text-[var(--muted)]">{q ? `No encontramos “${query.trim()}” en la carta.` : 'Todavía no tienes favoritos.'}</p>
        )}
        {sections.filter((s) => s.items.length > 0).map((s) => (
          <section key={s.key} className="mt-4">
            <h2 className="mb-4 flex items-baseline gap-2 text-xl font-extrabold uppercase tracking-tight">
              {s.title}<span className="text-sm font-semibold text-[var(--muted)]">({s.items.length})</span>
            </h2>
            <div className={gridCls}>
              {s.items.map((p, i) => {
                const available = isProductAvailable(p, realBranchId)
                return (
                  <ProductCard key={`${activeCat}-${p.id}`} p={p} available={available} theme={theme} cur={cur} preview={!!preview}
                    orderingEnabled={orderingEnabled}
                    fav={favs.includes(p.id)} delay={i} onOpen={() => openProduct(p)}
                    onAdd={() => { if (preview || !available || !orderingEnabled) return; if (closed) notifyClosed(); else cart.add(p) }} onFav={() => toggleFav(p.id)} />
                )
              })}
            </div>
          </section>
        ))}
      </main>

      {/* Barra del pedido */}
      {!preview && !closed && orderingEnabled && cart.count > 0 && (
        <div className="sticky bottom-0 z-20 bg-gradient-to-t from-[var(--nav-bg)] via-[var(--nav-bg)] to-transparent p-3">
          <button onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-4xl items-center justify-between rounded-2xl bg-[var(--btn)] px-5 py-3.5 text-[var(--on-btn)] shadow-xl transition active:scale-[0.99]">
            <span className="flex items-center gap-2 font-semibold"><Icon name="cart" /> Ver pedido ({cart.count})</span>
            <span className="font-bold">{money(cur, cart.total)}</span>
          </button>
        </div>
      )}

      {closedToast && (
        <div role="alert" className="anim-pop-in fixed inset-x-0 bottom-6 z-30 mx-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-stone-900 px-4 py-3 text-center text-sm font-medium text-white shadow-xl">
          El local está cerrado. Podrás hacer tu pedido cuando abra.
        </div>
      )}

      {infoOpen && <InfoSheet r={r} address={address} mapHref={mapsHref} phone={branch?.phone || r.phone} contact={contact} onClose={() => setInfoOpen(false)} />}
      {selected && (
        <ProductSheet
          p={selected}
          available={isProductAvailable(selected, realBranchId)}
          closed={closed}
          orderingEnabled={orderingEnabled}
          cur={cur}
          onClose={() => setSelected(null)}
          onAdd={(selectedOptions) => {
            if (!orderingEnabled || closed || !isProductAvailable(selected, realBranchId)) return
            cart.add({
              ...selected,
              selectedOptions,
            })
            setSelected(null)
          }}
        />
      )}
      {selectedPromo && (
        <PromotionSheet
          promo={selectedPromo}
          cur={cur}
          closed={closed}
          orderingEnabled={orderingEnabled}
          onClose={() => setSelectedPromo(null)}
          onAdd={() => {
            if (!orderingEnabled || closed || selectedPromo.price == null) return
            cart.add({
              id: selectedPromo.id,
              name: selectedPromo.title,
              price: Number(selectedPromo.price),
              image_url: selectedPromo.image_url,
              kind: 'promo',
            })
            setSelectedPromo(null)
          }}
        />
      )}
      {cartOpen && !closed && orderingEnabled && (
        <CartSheet
          restaurantId={r.id}
          restaurant={r.name}
          cur={cur}
          branches={allBranches}
          branchId={branch?.id ?? null}
          onBranch={chooseBranch}
          phone={contact}
          deliveryEnabled={deliveryEnabled}
          pickupEnabled={pickupEnabled}
          deliveryZonesEnabled={r.delivery_zones_enabled}
          deliveryZones={r.delivery_zones}
          onClose={() => setCartOpen(false)}
          onSent={() => { cart.clear(); setCartOpen(false) }}
        />
      )}
    </div>
  )
}