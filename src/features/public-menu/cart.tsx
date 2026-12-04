import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product, Promotion } from '@/types'

export interface SelectedCartOption {
  id: string
  name: string
  price_delta: number
  group_name?: string
}

export interface CartLine {
  lineKey: string
  id: string
  name: string
  price: number
  qty: number
  image_url?: string | null
  /** 'promo' = promoción; sin valor = producto normal */
  kind?: 'promo'
  selectedOptions?: SelectedCartOption[]
}

type CartItem = Pick<Product, 'id' | 'name' | 'price' | 'image_url'> & {
  kind?: 'promo'
  selectedOptions?: SelectedCartOption[]
}

interface CartCtx {
  lines: CartLine[]
  count: number
  total: number
  add: (p: CartItem) => void
  setQty: (lineKeyOrId: string, qty: number) => void
  clear: () => void
  sync: (products: Product[], promotions?: Promotion[]) => void
}

const Ctx = createContext<CartCtx>(null!)
export const useCart = () => useContext(Ctx)

function normalizeOptions(raw?: SelectedCartOption[]): SelectedCartOption[] {
  if (!Array.isArray(raw) || raw.length === 0) return []
  const seen = new Set<string>()
  const clean: SelectedCartOption[] = []
  for (const opt of raw) {
    if (!opt || !opt.id || seen.has(opt.id)) continue
    seen.add(opt.id)
    const rawDelta = Number(opt.price_delta)
    const priceDelta = Number.isFinite(rawDelta) && rawDelta >= 0 ? rawDelta : 0
    clean.push({
      id: opt.id,
      name: opt.name,
      price_delta: priceDelta,
      ...(opt.group_name ? { group_name: opt.group_name } : {}),
    })
  }
  return clean
}

function buildLineKey(
  id: string,
  kind: 'promo' | undefined,
  opts: SelectedCartOption[] | undefined,
): string {
  const sortedIds = (opts ?? [])
    .map((o) => o.id)
    .filter(Boolean)
    .sort()
    .join(',')
  return `${kind ?? 'product'}::${id}::${sortedIds}`
}

function resolveLineKey(line: CartLine): string {
  return line.lineKey || buildLineKey(line.id, line.kind, line.selectedOptions)
}

export function CartProvider({ storageKey, children }: { storageKey?: string; children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    if (!storageKey) return []
    try {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed.map((item: CartLine) => {
        const opts = normalizeOptions(item.selectedOptions)
        return {
          ...item,
          price: Number(item.price) || 0,
          qty: Math.min(99, Math.max(1, Number(item.qty) || 1)),
          ...(opts.length > 0 ? { selectedOptions: opts } : {}),
          lineKey: item.lineKey || buildLineKey(item.id, item.kind, opts),
        }
      })
    } catch {
      return []
    }
  })

  useEffect(() => {
    if (!storageKey) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines))
    } catch {
      /* almacenamiento no disponible */
    }
  }, [lines, storageKey])

  const add = useCallback((p: CartItem) => {
    const opts = p.kind === 'promo' ? [] : normalizeOptions(p.selectedOptions)
    const optionsDelta = opts.reduce((acc, o) => acc + o.price_delta, 0)
    const basePrice = Number(p.price) || 0
    const unitPrice = basePrice + optionsDelta
    const key = buildLineKey(p.id, p.kind, opts)

    setLines((ls) => {
      const idx = ls.findIndex((l) => resolveLineKey(l) === key)
      if (idx >= 0) {
        return ls.map((l, k) =>
          k === idx
            ? {
                ...l,
                lineKey: key,
                price: unitPrice,
                qty: Math.min(99, l.qty + 1),
                image_url: p.image_url ?? l.image_url,
                ...(opts.length > 0 ? { selectedOptions: opts } : { selectedOptions: undefined }),
              }
            : l,
        )
      }
      return [
        ...ls,
        {
          lineKey: key,
          id: p.id,
          name: p.name,
          price: unitPrice,
          qty: 1,
          image_url: p.image_url ?? null,
          ...(p.kind ? { kind: p.kind } : {}),
          ...(opts.length > 0 ? { selectedOptions: opts } : {}),
        },
      ]
    })
  }, [])

  const setQty = useCallback((lineKeyOrId: string, qty: number) => {
    setLines((ls) => {
      if (qty <= 0) {
        return ls.filter((l) => resolveLineKey(l) !== lineKeyOrId && l.id !== lineKeyOrId)
      }
      return ls.map((l) =>
        resolveLineKey(l) === lineKeyOrId || l.id === lineKeyOrId
          ? { ...l, lineKey: resolveLineKey(l), qty: Math.min(99, qty) }
          : l,
      )
    })
  }, [])

  const clear = useCallback(() => setLines([]), [])

  // Quita productos y promociones que ya no existen / están agotados y actualiza precios vigentes
  const sync = useCallback((products: Product[], promotions: Promotion[] = []) => {
    setLines((ls) => {
      const next = ls.flatMap((l) => {
        const key = resolveLineKey(l)
        if (l.kind === 'promo') {
          const pr = promotions.find((x) => x.id === l.id)
          return pr && pr.price != null
            ? [
                {
                  ...l,
                  lineKey: key,
                  name: pr.title,
                  price: Number(pr.price),
                  image_url: pr.image_url ?? null,
                },
              ]
            : []
        }

        const p = products.find((x) => x.id === l.id)
        if (!p || !p.is_available) return []

        const opts = normalizeOptions(l.selectedOptions)
        let unitPrice = Number(p.price)

        if (opts.length > 0 && Array.isArray(p.option_groups) && p.option_groups.length > 0) {
          const allOptionsMap = new Map<string, { price_delta: number; is_available: boolean }>()
          for (const grp of p.option_groups) {
            for (const opt of grp.options ?? []) {
              allOptionsMap.set(opt.id, {
                price_delta: Number(opt.price_delta) || 0,
                is_available: opt.is_available !== false,
              })
            }
          }

          let deltaSum = 0
          for (const sel of opts) {
            const dbOpt = allOptionsMap.get(sel.id)
            if (!dbOpt || !dbOpt.is_available) return []
            deltaSum += dbOpt.price_delta
          }
          unitPrice = Number(p.price) + deltaSum
        } else if (opts.length > 0) {
          unitPrice = Number(p.price) + opts.reduce((acc, o) => acc + o.price_delta, 0)
        }

        return [
          {
            ...l,
            lineKey: key,
            name: p.name,
            price: unitPrice,
            image_url: p.image_url ?? null,
            ...(opts.length > 0 ? { selectedOptions: opts } : {}),
          },
        ]
      })
      return JSON.stringify(next) === JSON.stringify(ls) ? ls : next
    })
  }, [])

  const value = useMemo(
    () => ({
      lines,
      add,
      setQty,
      clear,
      sync,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: lines.reduce((s, l) => s + l.qty * l.price, 0),
    }),
    [lines, add, setQty, clear, sync],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}