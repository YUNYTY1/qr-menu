import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product, Promotion, PublicRestaurant } from '@/types'
import { money } from '@/lib/format'
import { prettySentence, prettyTitle } from '@/lib/text'
import { cleanPhone, whatsappUrl } from '@/lib/wa'
import Icon from '@/components/ui/Icon'
import { Ico, SOCIALS, socialUrl } from './menuHelpers'
import { Thumb } from './ProductCard'
import type { SelectedCartOption } from './cart'

export function Sheet({ onClose, title, children }: { onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="anim-fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="anim-sheet-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[var(--surface)] text-[var(--card-text)] shadow-2xl sm:max-w-md sm:rounded-3xl">
        {children}
      </div>
    </div>
  )
}

export function InfoSheet({
  r, address, mapHref, phone, contact, onClose,
}: {
  r: PublicRestaurant
  address: string | null | undefined
  mapHref?: string
  phone: string | null | undefined
  contact: string | null | undefined
  onClose: () => void
}) {
  return (
    <Sheet onClose={onClose} title="Información del local">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--card-border)] bg-[var(--surface)] p-5">
        <h2 className="text-lg font-bold">Información</h2>
        <button onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--secondary)] text-xl font-bold text-[var(--primary)]">
            {r.logo_url ? <img src={r.logo_url} alt="" className="h-full w-full object-cover" /> : r.name.charAt(0)}
          </div>
          <div>
            <p className="text-base font-bold">{r.name}</p>
            {(r.cuisine || r.city) && <p className="text-xs text-[var(--card-muted)]">{[r.cuisine, r.city].filter(Boolean).join(' · ')}</p>}
          </div>
        </div>
        {r.description && <p className="text-[var(--card-muted)]">{r.description}</p>}
        {address && (
          <a href={mapHref} target="_blank" rel="noreferrer" aria-label="Ver ubicación en el mapa"
            className="flex items-start gap-2 transition hover:text-[var(--primary)]">
            <Icon name="location" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
            <span className="underline decoration-dotted underline-offset-2">{address}</span>
            <Icon name="external" className="mt-1 h-3.5 w-3.5 shrink-0 opacity-60" />
          </a>
        )}
        {r.delivery_time && <p className="flex items-center gap-2"><Ico n="clock" className="h-4 w-4 shrink-0 text-[var(--primary)]" />Entrega: {r.delivery_time}</p>}
        {phone && (
          <a href={`tel:${cleanPhone(phone)}`} className="flex items-center gap-2"><Ico n="phone" className="h-4 w-4 shrink-0 text-[var(--primary)]" />{phone}</a>
        )}
        {r.hours.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--card-border)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--card-muted)]">Horario</p>
            {r.hours.map((h, i) => <p key={i}><span className="font-semibold">{h.label}:</span> {h.value}</p>)}
          </div>
        )}
        {SOCIALS.some((s) => r.socials?.[s.k]) && (
          <div className="flex flex-wrap gap-2 border-t border-[var(--card-border)] pt-4">
            {SOCIALS.map((s) => r.socials?.[s.k] && (
              <a key={s.k} href={socialUrl(r.socials[s.k]!)} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--card-muted)] hover:text-[var(--primary)]">
                <Ico n={s.icon} className="h-4 w-4" />{s.label}
              </a>
            ))}
          </div>
        )}
        {contact && (
          <a href={whatsappUrl(contact, `Hola, quisiera consultar en ${r.name}`)} target="_blank" rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn)] py-3 font-semibold text-[var(--on-btn)]">
            <Icon name="whatsapp" /> Escríbenos por WhatsApp
          </a>
        )}
      </div>
    </Sheet>
  )
}

export function ProductSheet({
  p,
  available,
  closed = false,
  orderingEnabled = true,
  cur,
  onClose,
  onAdd,
}: {
  p: Product
  available: boolean
  closed?: boolean
  orderingEnabled?: boolean
  cur: string
  onClose: () => void
  onAdd: (selectedOptions: SelectedCartOption[]) => void
}) {
  const groups = useMemo(() => {
    const raw = Array.isArray(p.option_groups) ? p.option_groups : []
    return raw
      .map((g) => ({
        ...g,
        options: (g.options ?? []).filter((o) => o.is_available !== false),
      }))
      .filter((g) => g.options.length > 0)
  }, [p.option_groups])

  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>({})

  useEffect(() => {
    setSelectedByGroup({})
  }, [p.id])

  function toggleOption(groupId: string, mode: 'single' | 'multiple', optionId: string) {
    if (!orderingEnabled) return
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? []
      if (mode === 'single') {
        const nextIds = current.includes(optionId) ? [] : [optionId]
        return { ...prev, [groupId]: nextIds }
      }
      const nextIds = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId]
      return { ...prev, [groupId]: nextIds }
    })
  }

  const chosenOptions = useMemo<SelectedCartOption[]>(() => {
    const result: SelectedCartOption[] = []
    for (const grp of groups) {
      const picked = new Set(selectedByGroup[grp.id] ?? [])
      for (const opt of grp.options) {
        if (picked.has(opt.id)) {
          const delta = Number(opt.price_delta)
          result.push({
            id: opt.id,
            name: opt.name,
            price_delta: Number.isFinite(delta) && delta >= 0 ? delta : 0,
            group_name: grp.name,
          })
        }
      }
    }
    return result
  }, [groups, selectedByGroup])

  const unitPrice = Number(p.price) + chosenOptions.reduce((acc, o) => acc + o.price_delta, 0)

  return (
    <Sheet onClose={onClose} title={p.name}>
      {p.image_url ? (
        <div className="relative">
          <Thumb p={p} available={available} className="aspect-[4/3] w-full" />
          <button type="button" onClick={onClose} aria-label="Cerrar" className="absolute right-3 top-3 rounded-full bg-black/60 p-1.5 text-white"><Icon name="close" className="h-5 w-5" /></button>
        </div>
      ) : (
        <div className="flex justify-end p-3">
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full bg-black/10 p-1.5"><Icon name="close" className="h-5 w-5" /></button>
        </div>
      )}
      <div className="space-y-3.5 p-5 pt-3">
        <div>
          <h2 className="text-xl font-bold">{prettyTitle(p.name)}</h2>
          {p.description && <p className="mt-1 text-sm text-[var(--card-muted)]">{prettySentence(p.description)}</p>}
          <p className="mt-1.5 text-xl font-extrabold text-[var(--primary)]">{money(cur, unitPrice)}</p>
        </div>

        {groups.length > 0 && (
          <div className="space-y-3 border-t border-[var(--card-border)] pt-3">
            {groups.map((grp) => {
              const picked = new Set(selectedByGroup[grp.id] ?? [])
              const isSingle = grp.selection_mode === 'single'
              return (
                <div key={grp.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide">{prettyTitle(grp.name)}</p>
                    {orderingEnabled && (
                      <span className="text-[11px] text-[var(--card-muted)]">
                        {isSingle ? 'Opcional · 1 sola (toca de nuevo para quitar)' : 'Opcional · varias'}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {grp.options.map((opt) => {
                      const active = orderingEnabled && picked.has(opt.id)
                      const delta = Number(opt.price_delta) || 0
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!orderingEnabled}
                          onClick={() => toggleOption(grp.id, grp.selection_mode, opt.id)}
                          aria-pressed={active}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition disabled:cursor-default ${
                            active
                              ? 'border-[var(--primary)] bg-[var(--primary)]/10 font-semibold'
                              : 'border-[var(--card-border)] hover:border-[var(--primary)]/50'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            {orderingEnabled && (
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                                  isSingle ? 'rounded-full' : 'rounded'
                                } ${
                                  active
                                    ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]'
                                    : 'border-[var(--card-muted)]'
                                }`}
                              >
                                {active && <span className={isSingle ? 'h-1.5 w-1.5 rounded-full bg-current' : 'text-[10px] font-bold leading-none'}>✓</span>}
                              </span>
                            )}
                            <span className="truncate">{prettyTitle(opt.name)}</span>
                          </span>
                          <span className="shrink-0 text-xs font-bold text-[var(--card-muted)]">
                            {delta > 0 ? `+${money(cur, delta)}` : 'Gratis'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {orderingEnabled && (
          <button
            type="button"
            onClick={() => onAdd(chosenOptions)}
            disabled={!available || closed}
            className="mt-2 w-full rounded-xl bg-[var(--btn)] py-3 font-semibold text-[var(--on-btn)] transition active:scale-[0.98] disabled:opacity-40"
          >
            {closed ? 'Cerrado por ahora' : available ? `Agregar al pedido · ${money(cur, unitPrice)}` : 'Agotado'}
          </button>
        )}
      </div>
    </Sheet>
  )
}

export function PromotionSheet({
  promo,
  cur,
  closed = false,
  orderingEnabled = true,
  onClose,
  onAdd,
}: {
  promo: Promotion
  cur: string
  closed?: boolean
  orderingEnabled?: boolean
  onClose: () => void
  onAdd?: () => void
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  if (!promo.image_url) return null

  const hasPrice = promo.price != null
  const canOrder = orderingEnabled && hasPrice

  return (
    <div
      className="anim-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={promo.title}
        onMouseDown={(e) => e.stopPropagation()}
        className="anim-pop-in relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[var(--surface)] text-[var(--card-text)] shadow-2xl"
      >
        <div className="relative bg-black/90">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar promoción"
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80 active:scale-90"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
          <img
            src={promo.image_url}
            alt={promo.title}
            className="max-h-[62vh] w-full object-contain"
          />
        </div>

        <div className="space-y-2.5 p-5">
          <h2 className="text-lg font-bold leading-snug">{prettyTitle(promo.title)}</h2>
          {promo.description && (
            <p className="text-sm text-[var(--card-muted)]">{prettySentence(promo.description)}</p>
          )}
          {hasPrice && (
            <p className="text-xl font-extrabold text-[var(--primary)]">{money(cur, promo.price!)}</p>
          )}
          {canOrder && (
            <button
              type="button"
              onClick={onAdd}
              disabled={closed}
              className="mt-2 w-full rounded-xl bg-[var(--btn)] py-3 font-semibold text-[var(--on-btn)] transition active:scale-[0.98] disabled:opacity-40"
            >
              {closed ? 'Cerrado por ahora' : 'Agregar promoción al pedido'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}