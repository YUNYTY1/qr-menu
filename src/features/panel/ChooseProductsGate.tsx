import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { money } from '@/lib/format'
import { useData } from '@/hooks/useData'
import type { Category, Product } from '@/types'
import { Button } from '@/components/ui/Button'
import { ErrorBox, PageHeader, PageLoader, useToast } from '@/components/ui/Feedback'
import { ConfirmDialog } from '@/components/ui/Modal'
import Icon from '@/components/ui/Icon'
import { useRestaurant } from './RestaurantContext'

/**
 * Se muestra en lugar del panel cuando el restaurante tiene más productos
 * activos que los que permite su plan (por ejemplo, tras bajar de plan).
 * El cliente elige cuáles dejar activos; el resto se oculta (no se borra).
 */
export default function ChooseProductsGate() {
  const { restaurant, limits, subscription, reload } = useRestaurant()
  const toast = useToast()
  const max = limits.max_products

  const { data, loading, error, reload: reloadData } = useData(async () => {
    const [categories, products] = await Promise.all([
      unwrap<Category[]>(
        supabase.from('categories').select('*').eq('restaurant_id', restaurant.id).order('sort_order')
      ),
      unwrap<Product[]>(
        supabase
          .from('products')
          .select('*')
          .eq('restaurant_id', restaurant.id)
          .eq('is_published', true)
          .order('sort_order')
          .order('created_at')
      ),
    ])
    return { categories, products }
  }, [restaurant.id])

  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  // Productos en el orden de la carta: primero por categoría, luego por producto
  const ordered = useMemo(() => {
    if (!data) return []
    const pos = new Map(data.categories.map((c, i) => [c.id, i]))
    return [...data.products].sort(
      (a, b) => (pos.get(a.category_id) ?? 0) - (pos.get(b.category_id) ?? 0)
    )
  }, [data])

  // Por defecto queda marcada la cantidad que permite el plan (los primeros de la carta)
  const selected = useMemo(
    () => picked ?? new Set(ordered.slice(0, Math.max(0, max)).map((p) => p.id)),
    [picked, ordered, max]
  )

  const groups = useMemo(() => {
    if (!data) return []
    return data.categories
      .map((c) => ({ cat: c, items: ordered.filter((p) => p.category_id === c.id) }))
      .filter((g) => g.items.length > 0)
  }, [data, ordered])

  const total = ordered.length
  const count = selected.size
  const full = count >= max
  const toHide = Math.max(0, total - count)

  const deadline = subscription?.limits_grace_until ? new Date(subscription.limits_grace_until) : null
  const deadlineTxt = deadline
    ? deadline.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' })
    : null
  const expired = !!deadline && deadline.getTime() <= Date.now()

  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else if (next.size < max) next.add(id)
    setPicked(next)
  }

  async function confirmKeep() {
    setBusy(true)
    try {
      const { error: rpcError } = await supabase.rpc('keep_products', {
        p_restaurant: restaurant.id,
        p_keep: Array.from(selected),
      })
      if (rpcError) throw rpcError
      toast(`Listo: tu carta quedó con ${count} productos activos`)
      setConfirm(false)
      reload()
    } catch (e) {
      toast(errMsg(e), 'error')
      setConfirm(false)
    } finally {
      setBusy(false)
    }
  }

  if (loading && !data) return <PageLoader />
  if (error && !data) return <ErrorBox message={error} onRetry={reloadData} />

  return (
    <div className="pb-4">
      <PageHeader
        title="Elige tus productos activos"
        subtitle={`Tu plan permite ${max} productos y tienes ${total} en tu carta.`}
      />

      <div
        role="alert"
        className="anim-pop-in mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        <p className="font-semibold">
          Marca los {max} productos que quieres mantener en tu carta.
        </p>
        <p className="mt-1">
          Los demás se ocultan, pero <strong>no se borran</strong>: si luego subes de plan, vuelven a estar disponibles.
        </p>
        <p className="mt-1">
          Mientras no elijas, tu carta pública muestra solo los primeros {max} productos.
          {deadlineTxt && !expired && (
            <> Si no eliges antes del <strong>{deadlineTxt}</strong>, el resto se ocultará definitivamente.</>
          )}
        </p>
        {expired && (
          <p className="mt-1">
            El plazo ya terminó. Confirma tu selección ahora; si no, el sistema ocultará los últimos productos
            en las próximas horas.
          </p>
        )}
        <Link
          to={`/panel/${restaurant.id}/plan`}
          className="mt-2 inline-block font-semibold text-amber-950 underline"
        >
          Prefiero subir a un plan con más productos →
        </Link>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setPicked(new Set())}>
          Desmarcar todos
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setPicked(null)}>
          Elegir los primeros {max}
        </Button>
        {full && (
          <span className="text-xs font-medium text-slate-500">
            Ya elegiste {max}. Desmarca uno para elegir otro.
          </span>
        )}
      </div>

      <div className="space-y-5">
        {groups.map(({ cat, items }) => (
          <section key={cat.id}>
            <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">{cat.name}</h2>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {items.map((p) => {
                const on = selected.has(p.id)
                const blocked = !on && full
                return (
                  <label
                    key={p.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-2.5 transition ${on ? 'border-orange-300 bg-orange-50/60' : 'border-slate-200 bg-white'
                      } ${blocked ? 'cursor-not-allowed opacity-50' : 'hover:border-orange-200'}`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={blocked}
                      onChange={() => toggle(p.id)}
                      className="h-5 w-5 shrink-0 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                    />
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                      {p.image_url ? (
                        <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <Icon name="image" className="h-5 w-5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{p.name}</span>
                    <span className="shrink-0 whitespace-nowrap rounded-lg bg-orange-50 px-2 py-0.5 text-sm font-bold text-orange-700">
                      {money(restaurant.currency, p.price)}
                    </span>
                  </label>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Barra fija con el contador y el botón de confirmar */}
      <div className="sticky bottom-3 z-10 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <p className="text-sm font-semibold text-slate-700">
          <span className={full ? 'text-emerald-600' : 'text-slate-900'}>{count}</span> de {max} elegidos
        </p>
        <Button disabled={count === 0 || count > max} onClick={() => setConfirm(true)}>
          Confirmar
        </Button>
      </div>

      <ConfirmDialog
        open={confirm}
        title="Confirmar productos activos"
        message={
          toHide > 0
            ? `Se mantendrán ${count} productos activos y ${toHide} quedarán ocultos (no se borran). ¿Confirmar?`
            : `Se mantendrán ${count} productos activos. ¿Confirmar?`
        }
        onCancel={() => (busy ? undefined : setConfirm(false))}
        onConfirm={confirmKeep}
      />
    </div>
  )
}