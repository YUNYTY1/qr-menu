import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { money } from '@/lib/format'
import { parsePrice } from '@/lib/validators'
import { useData } from '@/hooks/useData'
import type {
  Branch,
  Category,
  OptionSelectionMode,
  Product,
  ProductOption,
  ProductOptionGroup,
} from '@/types'
import { Button, IconButton } from '@/components/ui/Button'
import { Card, EmptyState, ErrorBox, PageHeader, PageLoader, Pill, useToast } from '@/components/ui/Feedback'
import { Field, Input, Select, Textarea, Toggle } from '@/components/ui/Form'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import ImageUpload from '@/components/ui/ImageUpload'
import Icon, { type IconName } from '@/components/ui/Icon'
import ImportMenuModal from './ImportMenuModal'
import { useRestaurant } from './RestaurantContext'
import { SectionGuide } from './SectionGuide'
import { MenuSetupOffer } from './MenuSetupOffer'

const MAX_OPTION_GROUPS = 5
const MAX_OPTIONS_PER_GROUP = 20
const MAX_OPTION_NAME_LEN = 80
const MAX_PRICE_DELTA = 99999

interface OptionDraft {
  clientKey: string
  id?: string
  name: string
  priceDelta: string
  isAvailable: boolean
}

interface OptionGroupDraft {
  clientKey: string
  id?: string
  name: string
  selectionMode: OptionSelectionMode
  options: OptionDraft[]
}

interface Form {
  id?: string
  name: string
  description: string
  price: string
  category_id: string
  image_url: string | null
  is_available: boolean
  is_published: boolean
  unavailable_branch_ids: string[]
  optionGroups: OptionGroupDraft[]
}

let keySeq = 0
function nextKey(prefix: string) {
  keySeq += 1
  return `${prefix}-${keySeq}`
}

function makeOptionDraft(opt?: Partial<ProductOption>): OptionDraft {
  return {
    clientKey: nextKey('opt'),
    id: opt?.id,
    name: opt?.name ?? '',
    priceDelta: opt && Number(opt.price_delta) > 0 ? String(Number(opt.price_delta)) : '',
    isAvailable: opt?.is_available ?? true,
  }
}

function makeGroupDraft(grp?: ProductOptionGroup, options?: ProductOption[]): OptionGroupDraft {
  const sourceOpts = options ?? grp?.options ?? []
  return {
    clientKey: nextKey('grp'),
    id: grp?.id,
    name: grp?.name ?? '',
    selectionMode: grp?.selection_mode ?? 'single',
    options: sourceOpts.length > 0 ? sourceOpts.map((o) => makeOptionDraft(o)) : [makeOptionDraft()],
  }
}

/** Tres puntos (menú de más acciones) */
function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  )
}

/** Fila grande y fácil de tocar para la hoja de acciones (celular) */
function SheetAction({ icon, label, onClick, disabled, danger }: {
  icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm font-semibold transition active:scale-[0.99] disabled:opacity-40 ${
        danger
          ? 'text-rose-600 active:bg-rose-50 [.panel-dark_&]:text-rose-400 [.panel-dark_&]:active:bg-rose-950/50'
          : 'text-slate-700 active:bg-slate-100 [.panel-dark_&]:text-slate-200 [.panel-dark_&]:active:bg-slate-800'
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          danger
            ? 'bg-rose-50 [.panel-dark_&]:bg-rose-950/60'
            : 'bg-slate-100 text-slate-600 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-300'
        }`}
      >
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  )
}

export default function ProductsPage() {
  const { restaurant, canWrite, limits } = useRestaurant()
  const toast = useToast()
  const { data, loading, error, reload, setData } = useData(async () => {
    const [categories, products, branches, optionGroups, options] = await Promise.all([
      unwrap<Category[]>(supabase.from('categories').select('*').eq('restaurant_id', restaurant.id).order('sort_order')),
      unwrap<Product[]>(supabase.from('products').select('*').eq('restaurant_id', restaurant.id).order('sort_order').order('created_at')),
      unwrap<Branch[]>(supabase.from('branches').select('*').eq('restaurant_id', restaurant.id).eq('is_active', true).order('name')),
      unwrap<ProductOptionGroup[]>(
        supabase.from('product_option_groups').select('*').eq('restaurant_id', restaurant.id).order('sort_order').order('created_at')
      ),
      unwrap<ProductOption[]>(
        supabase.from('product_options').select('*').eq('restaurant_id', restaurant.id).order('sort_order').order('created_at')
      ),
    ])

    const optsByGroup = new Map<string, ProductOption[]>()
    for (const opt of options) {
      const list = optsByGroup.get(opt.group_id) ?? []
      list.push(opt)
      optsByGroup.set(opt.group_id, list)
    }

    const groupsByProduct = new Map<string, ProductOptionGroup[]>()
    for (const grp of optionGroups) {
      const list = groupsByProduct.get(grp.product_id) ?? []
      list.push({ ...grp, options: optsByGroup.get(grp.id) ?? [] })
      groupsByProduct.set(grp.product_id, list)
    }

    const enrichedProducts = products.map((p) => ({
      ...p,
      option_groups: groupsByProduct.get(p.id) ?? [],
    }))

    return { categories, products: enrichedProducts, branches }
  }, [restaurant.id])

  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [form, setForm] = useState<Form | null>(null)
  const [del, setDel] = useState<Product | null>(null)
  const [menuFor, setMenuFor] = useState<Product | null>(null)
  const [importing, setImporting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [animId, setAnimId] = useState<string | null>(null)

  const catName = useMemo(() => new Map((data?.categories ?? []).map((c) => [c.id, c.name])), [data])
  const filtered = useMemo(
    () =>
      (data?.products ?? []).filter(
        (p) => (!cat || p.category_id === cat) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))
      ),
    [data?.products, cat, q]
  )
  const total = data?.products.length ?? 0
  const published = data?.products.filter((p) => p.is_published).length ?? 0
  const hiddenCount = total - published
  const max = limits.max_products
  const reached = max >= 0 && published >= max
  const branches = data?.branches ?? []

  function triggerPulse(id: string) {
    setAnimId(id)
    setTimeout(() => setAnimId((curr) => (curr === id ? null : curr)), 450)
  }

  function openNew() {
    setErr(null)
    setForm({
      name: '',
      description: '',
      price: '',
      category_id: cat || data?.categories[0]?.id || '',
      image_url: null,
      is_available: true,
      is_published: true,
      unavailable_branch_ids: [],
      optionGroups: [],
    })
  }

  function openEdit(p: Product) {
    setErr(null)
    setForm({
      id: p.id,
      name: p.name,
      description: p.description ?? '',
      price: String(p.price),
      category_id: p.category_id,
      image_url: p.image_url,
      is_available: p.is_available,
      is_published: p.is_published,
      unavailable_branch_ids: p.unavailable_branch_ids ?? [],
      optionGroups: (p.option_groups ?? []).map((g) => makeGroupDraft(g)),
    })
  }

  function toggleBranchAvailability(branchId: string, checked: boolean) {
    if (!form) return
    setForm((prev) => {
      if (!prev) return prev
      const current = new Set(prev.unavailable_branch_ids)
      if (checked) {
        current.delete(branchId)
      } else {
        current.add(branchId)
      }
      return { ...prev, unavailable_branch_ids: Array.from(current) }
    })
  }

  function addOptionGroup() {
    setForm((prev) => {
      if (!prev || prev.optionGroups.length >= MAX_OPTION_GROUPS) return prev
      return { ...prev, optionGroups: [...prev.optionGroups, makeGroupDraft()] }
    })
  }

  function removeOptionGroup(groupKey: string) {
    setForm((prev) => {
      if (!prev) return prev
      return { ...prev, optionGroups: prev.optionGroups.filter((g) => g.clientKey !== groupKey) }
    })
  }

  function moveOptionGroup(index: number, delta: -1 | 1) {
    setForm((prev) => {
      if (!prev) return prev
      const target = index + delta
      if (target < 0 || target >= prev.optionGroups.length) return prev
      const next = [...prev.optionGroups]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return { ...prev, optionGroups: next }
    })
  }

  function updateOptionGroup(groupKey: string, patchGroup: Partial<OptionGroupDraft>) {
    setForm((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        optionGroups: prev.optionGroups.map((g) => (g.clientKey === groupKey ? { ...g, ...patchGroup } : g)),
      }
    })
  }

  function addOptionItem(groupKey: string) {
    setForm((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        optionGroups: prev.optionGroups.map((g) => {
          if (g.clientKey !== groupKey || g.options.length >= MAX_OPTIONS_PER_GROUP) return g
          return { ...g, options: [...g.options, makeOptionDraft()] }
        }),
      }
    })
  }

  function removeOptionItem(groupKey: string, optionKey: string) {
    setForm((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        optionGroups: prev.optionGroups.map((g) => {
          if (g.clientKey !== groupKey) return g
          return { ...g, options: g.options.filter((o) => o.clientKey !== optionKey) }
        }),
      }
    })
  }

  function moveOptionItem(groupKey: string, index: number, delta: -1 | 1) {
    setForm((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        optionGroups: prev.optionGroups.map((g) => {
          if (g.clientKey !== groupKey) return g
          const target = index + delta
          if (target < 0 || target >= g.options.length) return g
          const nextOpts = [...g.options]
          const [item] = nextOpts.splice(index, 1)
          nextOpts.splice(target, 0, item)
          return { ...g, options: nextOpts }
        }),
      }
    })
  }

  function updateOptionItem(groupKey: string, optionKey: string, patchOpt: Partial<OptionDraft>) {
    setForm((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        optionGroups: prev.optionGroups.map((g) => {
          if (g.clientKey !== groupKey) return g
          return {
            ...g,
            options: g.options.map((o) => (o.clientKey === optionKey ? { ...o, ...patchOpt } : o)),
          }
        }),
      }
    })
  }

  function validateOptionGroups(groups: OptionGroupDraft[]): string | null {
    if (groups.length > MAX_OPTION_GROUPS) {
      return `Puedes agregar hasta ${MAX_OPTION_GROUPS} grupos de opciones por producto.`
    }
    for (let i = 0; i < groups.length; i += 1) {
      const g = groups[i]
      const gName = g.name.trim()
      if (!gName) return `Escribe el nombre del grupo de opciones #${i + 1}.`
      if (gName.length > MAX_OPTION_NAME_LEN) {
        return `El nombre del grupo "${gName.slice(0, 24)}…" supera los ${MAX_OPTION_NAME_LEN} caracteres.`
      }
      if (g.options.length === 0) {
        return `Agrega al menos una opción en el grupo "${gName}".`
      }
      if (g.options.length > MAX_OPTIONS_PER_GROUP) {
        return `El grupo "${gName}" permite hasta ${MAX_OPTIONS_PER_GROUP} opciones.`
      }
      for (let j = 0; j < g.options.length; j += 1) {
        const o = g.options[j]
        const oName = o.name.trim()
        if (!oName) return `Escribe el nombre de la opción #${j + 1} en "${gName}".`
        if (oName.length > MAX_OPTION_NAME_LEN) {
          return `La opción "${oName.slice(0, 24)}…" supera los ${MAX_OPTION_NAME_LEN} caracteres.`
        }
        const trimmedDelta = o.priceDelta.trim()
        if (trimmedDelta !== '') {
          const parsedDelta = parsePrice(trimmedDelta)
          if (parsedDelta === null || parsedDelta < 0 || parsedDelta > MAX_PRICE_DELTA) {
            return `El precio extra de "${oName}" debe estar entre 0 y ${MAX_PRICE_DELTA}.`
          }
        }
      }
    }
    return null
  }

  async function syncProductOptions(
    productId: string,
    groups: OptionGroupDraft[],
    previousGroups: ProductOptionGroup[]
  ) {
    const keptGroupIds = new Set(groups.map((g) => g.id).filter((id): id is string => Boolean(id)))
    for (const prevGrp of previousGroups) {
      if (!keptGroupIds.has(prevGrp.id)) {
        await unwrap(supabase.from('product_option_groups').delete().eq('id', prevGrp.id))
      }
    }

    for (let gIdx = 0; gIdx < groups.length; gIdx += 1) {
      const grp = groups[gIdx]
      const grpPayload = {
        restaurant_id: restaurant.id,
        product_id: productId,
        name: grp.name.trim(),
        selection_mode: grp.selectionMode,
        sort_order: gIdx,
      }

      let groupId = grp.id
      if (groupId) {
        await unwrap(supabase.from('product_option_groups').update(grpPayload).eq('id', groupId))
      } else {
        const createdGrp = await unwrap<ProductOptionGroup>(
          supabase.from('product_option_groups').insert(grpPayload).select().single()
        )
        groupId = createdGrp.id
      }

      const prevOpts = previousGroups.find((pg) => pg.id === grp.id)?.options ?? []
      const keptOptIds = new Set(grp.options.map((o) => o.id).filter((id): id is string => Boolean(id)))
      for (const prevOpt of prevOpts) {
        if (!keptOptIds.has(prevOpt.id)) {
          await unwrap(supabase.from('product_options').delete().eq('id', prevOpt.id))
        }
      }

      for (let oIdx = 0; oIdx < grp.options.length; oIdx += 1) {
        const opt = grp.options[oIdx]
        const rawDelta = opt.priceDelta.trim()
        const priceDelta = rawDelta === '' ? 0 : (parsePrice(rawDelta) ?? 0)
        const optPayload = {
          restaurant_id: restaurant.id,
          group_id: groupId,
          name: opt.name.trim(),
          price_delta: priceDelta,
          is_available: opt.isAvailable,
          sort_order: oIdx,
        }

        if (opt.id) {
          await unwrap(supabase.from('product_options').update(optPayload).eq('id', opt.id))
        } else {
          await unwrap(supabase.from('product_options').insert(optPayload))
        }
      }
    }
  }

  async function save() {
    if (!form) return
    const price = parsePrice(form.price)
    if (!form.name.trim()) return setErr('Escribe el nombre del producto.')
    if (price === null) return setErr('El precio no es válido.')
    if (!form.category_id) return setErr('Selecciona una categoría. Si no tienes, crea una primero.')

    const optErr = validateOptionGroups(form.optionGroups)
    if (optErr) return setErr(optErr)

    const existingProduct = form.id ? data?.products.find((x) => x.id === form.id) : undefined
    const wasPublished = existingProduct?.is_published ?? false
    if (form.is_published && !wasPublished && reached) {
      return setErr('Llegaste al límite de productos activos de tu plan. Oculta otro producto primero.')
    }

    setBusy(true)
    setErr(null)
    try {
      const row = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        price,
        category_id: form.category_id,
        image_url: form.image_url,
        is_available: form.is_available,
        is_published: form.is_published,
        unavailable_branch_ids: form.unavailable_branch_ids,
      }

      let productId = form.id
      if (productId) {
        await unwrap(supabase.from('products').update(row).eq('id', productId))
        triggerPulse(productId)
      } else {
        const created = await unwrap<Product>(
          supabase.from('products').insert({ ...row, restaurant_id: restaurant.id }).select().single()
        )
        productId = created?.id
        if (productId) triggerPulse(productId)
      }

      if (productId) {
        await syncProductOptions(productId, form.optionGroups, existingProduct?.option_groups ?? [])
      }

      toast('Producto guardado')
      setForm(null)
      reload()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  async function patch(p: Product, change: Partial<Product>, msg: string) {
    triggerPulse(p.id)
    const snapshot = data
    setData((prev) =>
      prev
        ? { ...prev, products: prev.products.map((item) => (item.id === p.id ? { ...item, ...change } : item)) }
        : prev
    )
    try {
      await unwrap(supabase.from('products').update(change).eq('id', p.id))
      toast(msg)
    } catch (e) {
      setData(snapshot)
      toast(errMsg(e), 'error')
    }
  }

  async function duplicate(p: Product) {
    try {
      const created = await unwrap<Product>(
        supabase
          .from('products')
          .insert({
            restaurant_id: restaurant.id,
            category_id: p.category_id,
            name: `${p.name} (copia)`.slice(0, 120),
            description: p.description,
            price: p.price,
            image_url: p.image_url,
            is_available: p.is_available,
            is_published: false,
            unavailable_branch_ids: p.unavailable_branch_ids ?? [],
          })
          .select()
          .single()
      )

      const sourceGroups = p.option_groups ?? []
      for (let gIdx = 0; gIdx < sourceGroups.length; gIdx += 1) {
        const grp = sourceGroups[gIdx]
        const createdGrp = await unwrap<ProductOptionGroup>(
          supabase
            .from('product_option_groups')
            .insert({
              restaurant_id: restaurant.id,
              product_id: created.id,
              name: grp.name,
              selection_mode: grp.selection_mode,
              sort_order: grp.sort_order ?? gIdx,
            })
            .select()
            .single()
        )
        const sourceOpts = grp.options ?? []
        for (let oIdx = 0; oIdx < sourceOpts.length; oIdx += 1) {
          const opt = sourceOpts[oIdx]
          await unwrap(
            supabase.from('product_options').insert({
              restaurant_id: restaurant.id,
              group_id: createdGrp.id,
              name: opt.name,
              price_delta: opt.price_delta,
              is_available: opt.is_available,
              sort_order: opt.sort_order ?? oIdx,
            })
          )
        }
      }

      if (created?.id) triggerPulse(created.id)
      toast('Producto duplicado (queda oculto hasta que lo publiques)')
      reload()
    } catch (e) {
      toast(errMsg(e), 'error')
    }
  }

  function toggleAvailable(p: Product) {
    return patch(p, { is_available: !p.is_available }, p.is_available ? 'Marcado como agotado' : 'Disponible nuevamente')
  }

  function togglePublished(p: Product) {
    if (!p.is_published && reached) {
      toast('Llegaste al límite de productos activos. Oculta otro primero.', 'error')
      return Promise.resolve()
    }
    return patch(p, { is_published: !p.is_published }, p.is_published ? 'Producto oculto' : 'Producto publicado')
  }

  return (
    <div>
      <PageHeader
        title="Productos"
        subtitle={`${published} de ${max < 0 ? 'ilimitados' : max} productos activos${hiddenCount > 0 ? ` · ${hiddenCount} ${hiddenCount === 1 ? 'oculto' : 'ocultos'}` : ''}`}
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              variant="secondary"
              disabled={!canWrite || reached}
              onClick={() => setImporting(true)}
              className="flex-1 justify-center whitespace-nowrap sm:flex-initial"
            >
              ✨ Importar con IA
            </Button>
            <Button
              disabled={!canWrite || reached}
              onClick={openNew}
              className="flex-1 justify-center whitespace-nowrap sm:flex-initial"
            >
              <Icon name="plus" className="h-4 w-4" /> Nuevo producto
            </Button>
          </div>
        }
      />

      <SectionGuide section="products" restaurantId={restaurant.id} />

      {reached && (
        <p className="anim-pop-in mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 [.panel-dark_&]:border-amber-500/30 [.panel-dark_&]:bg-amber-950/50 [.panel-dark_&]:text-amber-200">
          Llegaste al límite de productos activos de tu plan. Oculta alguno para publicar otro, o contacta a Grupo Underty para ampliarlo.
        </p>
      )}

      {loading && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      {data && data.categories.length === 0 && (
        <EmptyState
          title="Primero crea una categoría"
          hint="Los productos se organizan dentro de categorías (ej. Pollos, Bebidas, Combos)."
          action={
            <Link
              to={`/panel/${restaurant.id}/categories`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-orange-50 px-3.5 py-2 text-sm font-semibold text-orange-700 transition-all duration-150 hover:bg-orange-100 active:scale-95 [.panel-dark_&]:bg-orange-500/15 [.panel-dark_&]:text-orange-300 [.panel-dark_&]:hover:bg-orange-500/25"
            >
              Ir a categorías →
            </Link>
          }
        />
      )}

      {data && data.categories.length > 0 && (
        <>
          <div className="anim-fade-in mb-4 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs [.panel-dark_&]:border-slate-800/90 [.panel-dark_&]:bg-[#111827]">
            <div className="grid gap-2.5 sm:grid-cols-[1fr_220px]">
              <Input
                placeholder="Buscar plato o bebida…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="!rounded-xl"
              />
              <Select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="hidden !rounded-xl sm:block"
              >
                <option value="">Todas las categorías</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="no-scrollbar -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5 sm:hidden">
              <button
                type="button"
                onClick={() => setCat('')}
                className={`min-h-[36px] shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                  cat === ''
                    ? 'bg-slate-900 text-white shadow-xs [.panel-dark_&]:bg-orange-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-300 [.panel-dark_&]:hover:bg-slate-700'
                }`}
              >
                Todos ({data.products.length})
              </button>
              {data.categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                    cat === c.id
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-300 [.panel-dark_&]:hover:bg-slate-700'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 && (
            <EmptyState
              title="Sin productos"
              hint="Agrega tu primer producto o ajusta la búsqueda."
            />
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((p) => {
              const unavailCount = p.unavailable_branch_ids?.length ?? 0
              const optGroupsCount = p.option_groups?.length ?? 0
              const cannotPublish = !p.is_published && reached
              return (
                <Card
                  key={p.id}
                  className={`anim-pop-in group flex gap-3 rounded-2xl border border-slate-200/80 !p-3 shadow-xs transition-all duration-200 sm:gap-3.5 sm:!p-3.5 sm:hover:-translate-y-0.5 sm:hover:border-orange-200 sm:hover:shadow-md [.panel-dark_&]:sm:hover:border-orange-500/40 ${
                    animId === p.id ? 'scale-[1.01] ring-2 ring-orange-400/70' : ''
                  } ${
                    !p.is_published || !p.is_available
                      ? 'bg-slate-50/70 [.panel-dark_&]:bg-[#0c1220]'
                      : 'bg-white [.panel-dark_&]:bg-[#111827]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!canWrite}
                    onClick={() => openEdit(p)}
                    aria-label={`Editar ${p.name}`}
                    className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400 ring-1 ring-slate-200/70 transition-all duration-150 active:scale-95 disabled:cursor-default sm:h-24 sm:w-24 sm:group-hover:ring-orange-300 [.panel-dark_&]:bg-slate-800 [.panel-dark_&]:text-slate-500 [.panel-dark_&]:ring-slate-700/80 [.panel-dark_&]:sm:group-hover:ring-orange-500/50"
                  >
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Icon name="image" className="h-7 w-7" />
                    )}
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() => openEdit(p)}
                          className="line-clamp-2 w-full break-words text-left text-[15px] font-semibold leading-snug text-slate-900 transition-colors hover:text-orange-600 disabled:cursor-default [.panel-dark_&]:text-slate-100 [.panel-dark_&]:hover:text-orange-400"
                        >
                          {p.name}
                        </button>
                        <p className="truncate text-xs font-medium text-slate-500 [.panel-dark_&]:text-slate-400">
                          {catName.get(p.category_id)}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-lg bg-orange-50 px-2 py-0.5 text-sm font-bold text-orange-700 [.panel-dark_&]:bg-orange-500/15 [.panel-dark_&]:text-orange-300">
                        {money(restaurant.currency, p.price)}
                      </span>
                    </div>

                    {(optGroupsCount > 0 || !p.is_published || unavailCount > 0) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {optGroupsCount > 0 && (
                          <Pill tone="slate">
                            {optGroupsCount} {optGroupsCount === 1 ? 'grupo de opciones' : 'grupos de opciones'}
                          </Pill>
                        )}
                        {!p.is_published && <Pill tone="amber">Oculto</Pill>}
                        {unavailCount > 0 && (
                          <Pill tone="amber">
                            Agotado en {unavailCount} {unavailCount === 1 ? 'sucursal' : 'sucursales'}
                          </Pill>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:hidden">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.is_available}
                        disabled={!canWrite}
                        onClick={() => toggleAvailable(p)}
                        className="flex min-h-[40px] min-w-0 items-center gap-2 rounded-lg pr-1 text-xs font-semibold text-slate-600 disabled:opacity-50 [.panel-dark_&]:text-slate-300"
                      >
                        <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${p.is_available ? 'bg-emerald-500' : 'bg-slate-300 [.panel-dark_&]:bg-slate-700'}`}>
                          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${p.is_available ? 'translate-x-4' : ''}`} />
                        </span>
                        <span className="truncate">{p.is_available ? 'Disponible' : 'Agotado'}</span>
                      </button>
                      <div className="flex shrink-0 items-center">
                        <IconButton label="Editar" disabled={!canWrite} onClick={() => openEdit(p)}>
                          <Icon name="edit" className="h-5 w-5" />
                        </IconButton>
                        <IconButton label="Más acciones" disabled={!canWrite} onClick={() => setMenuFor(p)}>
                          <DotsIcon />
                        </IconButton>
                      </div>
                    </div>

                    <div className="mt-auto hidden flex-wrap items-center gap-1 pt-2.5 sm:flex">
                      <Button
                        size="sm"
                        variant={p.is_available ? 'ghost' : 'secondary'}
                        disabled={!canWrite}
                        onClick={() => toggleAvailable(p)}
                        className="h-8 rounded-lg px-2.5 text-xs"
                      >
                        {p.is_available ? 'Marcar agotado' : 'Disponible'}
                      </Button>

                      <IconButton label="Editar" disabled={!canWrite} onClick={() => openEdit(p)}>
                        <Icon name="edit" className="h-4 w-4" />
                      </IconButton>

                      <IconButton label="Duplicar" disabled={!canWrite || reached} onClick={() => duplicate(p)}>
                        <Icon name="copy" className="h-4 w-4" />
                      </IconButton>

                      <IconButton
                        label={
                          p.is_published
                            ? 'Ocultar temporalmente'
                            : cannotPublish
                              ? 'Llegaste al límite de productos activos'
                              : 'Publicar'
                        }
                        disabled={!canWrite || cannotPublish}
                        onClick={() => togglePublished(p)}
                      >
                        <Icon name={p.is_published ? 'eye' : 'eyeoff'} className="h-4 w-4" />
                      </IconButton>

                      <IconButton
                        label="Eliminar"
                        disabled={!canWrite}
                        onClick={() => setDel(p)}
                        className="ml-auto text-slate-400 hover:bg-rose-50 hover:text-rose-600 [.panel-dark_&]:hover:bg-rose-950/60 [.panel-dark_&]:hover:text-rose-400"
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      <Modal open={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.name ?? ''}>
        {menuFor && (
          <div className="-mx-2 grid gap-1">
            <SheetAction
              icon="edit"
              label="Editar producto"
              onClick={() => { const p = menuFor; setMenuFor(null); openEdit(p) }}
            />
            <SheetAction
              icon="copy"
              label="Duplicar"
              disabled={reached}
              onClick={() => { const p = menuFor; setMenuFor(null); duplicate(p) }}
            />
            <SheetAction
              icon={menuFor.is_published ? 'eye' : 'eyeoff'}
              label={menuFor.is_published ? 'Ocultar temporalmente' : 'Publicar'}
              disabled={!menuFor.is_published && reached}
              onClick={() => { const p = menuFor; setMenuFor(null); togglePublished(p) }}
            />
            <SheetAction
              icon="trash"
              label="Eliminar"
              danger
              onClick={() => { const p = menuFor; setMenuFor(null); setDel(p) }}
            />
          </div>
        )}
      </Modal>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? 'Editar producto' : 'Nuevo producto'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button loading={busy} onClick={save}>
              Guardar producto
            </Button>
          </>
        }
      >
        {form && (
          <>
            <Field label="Nombre">
              <Input
                value={form.name}
                maxLength={120}
                placeholder="Ej. 1/4 de Pollo a la Brasa"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Precio (${restaurant.currency})`}>
                <Input
                  value={form.price}
                  inputMode="decimal"
                  placeholder="0.00"
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </Field>
              <Field label="Categoría">
                <Select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">Selecciona…</option>
                  {data?.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Descripción" hint={`${form.description.length}/600`}>
              <Textarea
                value={form.description}
                maxLength={600}
                placeholder="Incluye papas fritas, ensalada y cremas de la casa…"
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <ImageUpload
              restaurantId={restaurant.id}
              folder="products"
              label="Fotografía"
              value={form.image_url}
              onChange={(u) => setForm({ ...form, image_url: u })}
            />
            <div className="flex flex-wrap gap-x-8 gap-y-1 rounded-xl bg-slate-50 p-3.5 [.panel-dark_&]:bg-[#0b101d]">
              <Toggle
                checked={form.is_available}
                onChange={(v) => setForm({ ...form, is_available: v })}
                label="Disponible (si no, aparece “Agotado”)"
              />
              <Toggle
                checked={form.is_published}
                onChange={(v) => setForm({ ...form, is_published: v })}
                label="Publicado en el menú"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 [.panel-dark_&]:text-slate-200">
                    Opciones ({form.optionGroups.length}/{MAX_OPTION_GROUPS} grupos)
                  </p>
                  <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                    Opcionales para el cliente. En “Una sola” puede desmarcar para no elegir ninguna.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={form.optionGroups.length >= MAX_OPTION_GROUPS}
                  onClick={addOptionGroup}
                >
                  <Icon name="plus" className="h-4 w-4" /> Agregar grupo
                </Button>
              </div>

              {form.optionGroups.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300/80 px-3 py-2.5 text-xs text-slate-500 [.panel-dark_&]:border-slate-700 [.panel-dark_&]:text-slate-400">
                  Sin opciones. El cliente pedirá este producto directamente como hoy.
                </p>
              )}

              <div className="space-y-3">
                {form.optionGroups.map((grp, gIdx) => (
                  <div
                    key={grp.clientKey}
                    className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827]"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-start">
                      <Field label={`Grupo ${gIdx + 1}`} hint={`${grp.name.length}/${MAX_OPTION_NAME_LEN}`}>
                        <Input
                          value={grp.name}
                          maxLength={MAX_OPTION_NAME_LEN}
                          placeholder="Ej. Tipo o Temperatura"
                          onChange={(e) => updateOptionGroup(grp.clientKey, { name: e.target.value })}
                        />
                      </Field>

                      <Field label="Selección">
                        <Select
                          value={grp.selectionMode}
                          onChange={(e) =>
                            updateOptionGroup(grp.clientKey, {
                              selectionMode: e.target.value as OptionSelectionMode,
                            })
                          }
                        >
                          <option value="single">Una sola</option>
                          <option value="multiple">Varias opciones</option>
                        </Select>
                      </Field>

                      <div className="flex items-center gap-1 sm:mt-6">
                        <IconButton
                          label="Subir grupo"
                          disabled={gIdx === 0}
                          onClick={() => moveOptionGroup(gIdx, -1)}
                        >
                          <span className="text-xs font-bold">↑</span>
                        </IconButton>
                        <IconButton
                          label="Bajar grupo"
                          disabled={gIdx === form.optionGroups.length - 1}
                          onClick={() => moveOptionGroup(gIdx, 1)}
                        >
                          <span className="text-xs font-bold">↓</span>
                        </IconButton>
                        <IconButton
                          label="Eliminar grupo"
                          onClick={() => removeOptionGroup(grp.clientKey)}
                          className="text-slate-400 hover:bg-rose-50 hover:text-rose-600 [.panel-dark_&]:hover:bg-rose-950/60 [.panel-dark_&]:hover:text-rose-400"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </IconButton>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-100 pt-2.5 [.panel-dark_&]:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600 [.panel-dark_&]:text-slate-300">
                          Opciones ({grp.options.length}/{MAX_OPTIONS_PER_GROUP})
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={grp.options.length >= MAX_OPTIONS_PER_GROUP}
                          onClick={() => addOptionItem(grp.clientKey)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Icon name="plus" className="h-3.5 w-3.5" /> Añadir opción
                        </Button>
                      </div>

                      {grp.options.map((opt, oIdx) => (
                        <div
                          key={opt.clientKey}
                          className="grid gap-2 rounded-lg bg-slate-50/90 p-2.5 sm:grid-cols-[1fr_132px_auto] sm:items-center [.panel-dark_&]:bg-[#0b101d]"
                        >
                          <Input
                            value={opt.name}
                            maxLength={MAX_OPTION_NAME_LEN}
                            placeholder={oIdx === 0 ? 'Ej. Helada o Queso extra' : 'Nombre de opción'}
                            aria-label={`Nombre de opción ${oIdx + 1}`}
                            onChange={(e) =>
                              updateOptionItem(grp.clientKey, opt.clientKey, { name: e.target.value })
                            }
                          />

                          <Input
                            value={opt.priceDelta}
                            inputMode="decimal"
                            placeholder={`+0 (${restaurant.currency})`}
                            aria-label={`Precio extra de opción ${oIdx + 1}`}
                            onChange={(e) =>
                              updateOptionItem(grp.clientKey, opt.clientKey, { priceDelta: e.target.value })
                            }
                          />

                          <div className="flex flex-wrap items-center justify-between gap-1 sm:justify-end">
                            <Toggle
                              checked={opt.isAvailable}
                              onChange={(v) =>
                                updateOptionItem(grp.clientKey, opt.clientKey, { isAvailable: v })
                              }
                              label="Disp."
                            />
                            <IconButton
                              label="Subir opción"
                              disabled={oIdx === 0}
                              onClick={() => moveOptionItem(grp.clientKey, oIdx, -1)}
                            >
                              <span className="text-xs font-bold">↑</span>
                            </IconButton>
                            <IconButton
                              label="Bajar opción"
                              disabled={oIdx === grp.options.length - 1}
                              onClick={() => moveOptionItem(grp.clientKey, oIdx, 1)}
                            >
                              <span className="text-xs font-bold">↓</span>
                            </IconButton>
                            <IconButton
                              label="Eliminar opción"
                              onClick={() => removeOptionItem(grp.clientKey, opt.clientKey)}
                              className="text-slate-400 hover:bg-rose-50 hover:text-rose-600 [.panel-dark_&]:hover:bg-rose-950/60 [.panel-dark_&]:hover:text-rose-400"
                            >
                              <Icon name="trash" className="h-4 w-4" />
                            </IconButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {branches.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#0b101d]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 [.panel-dark_&]:text-slate-300">
                  Disponible en sucursales
                </p>
                <p className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                  Desmarca una sucursal si este producto se agotó o no se vende ahí.
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {branches.map((b) => {
                    const checked = !form.unavailable_branch_ids.includes(b.id)
                    return (
                      <label
                        key={b.id}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-orange-200 [.panel-dark_&]:border-slate-800 [.panel-dark_&]:bg-[#111827] [.panel-dark_&]:text-slate-200 [.panel-dark_&]:hover:border-orange-500/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => toggleBranchAvailability(b.id, e.target.checked)}
                          className="h-5 w-5 shrink-0 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                        />
                        <span className="min-w-0 truncate font-medium">{b.name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}

            {err && (
              <p role="alert" className="anim-pop-in rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 [.panel-dark_&]:bg-rose-950/60 [.panel-dark_&]:text-rose-200">
                {err}
              </p>
            )}
          </>
        )}
      </Modal>

      {importing && (
        <ImportMenuModal
          restaurantId={restaurant.id}
          currency={restaurant.currency}
          existing={data?.categories ?? []}
          slots={max < 0 ? -1 : Math.max(0, max - published)}
          onClose={() => setImporting(false)}
          onDone={() => {
            setImporting(false)
            reload()
          }}
        />
      )}

      <ConfirmDialog
        open={!!del}
        title="Eliminar producto"
        message={`¿Eliminar “${del?.name}”? Esta acción no se puede deshacer.`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          const target = del!
          const snapshot = data
          setDel(null)
          setData((prev) =>
            prev ? { ...prev, products: prev.products.filter((item) => item.id !== target.id) } : prev
          )
          try {
            await unwrap(supabase.from('products').delete().eq('id', target.id))
            toast('Producto eliminado')
          } catch (e) {
            setData(snapshot)
            toast(errMsg(e), 'error')
          }
        }}
      />

      <MenuSetupOffer restaurantId={restaurant.id} />
    </div>
  )
}