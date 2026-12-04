import { Link } from 'react-router-dom'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { fmtDate } from '@/lib/format'
import { useData } from '@/hooks/useData'
import {
  Card,
  EmptyState,
  ErrorBox,
  PageHeader,
  PageLoader,
  useToast,
} from '@/components/ui/Feedback'

type ReviewStatus = 'nueva' | 'revisada' | 'planificada' | 'hecha'

interface RestaurantRef {
  name: string
  slug: string
}

interface SuggestionRow {
  id: string
  restaurant_id: string
  week_start: string
  status: 'sent' | 'dismissed'
  message: string | null
  review_status: ReviewStatus
  created_at: string
  restaurants: RestaurantRef | RestaurantRef[] | null
}

const REVIEW_OPTIONS: { value: ReviewStatus; label: string }[] = [
  { value: 'nueva', label: 'nueva' },
  { value: 'revisada', label: 'revisada' },
  { value: 'planificada', label: 'planificada' },
  { value: 'hecha', label: 'hecha' },
]

function getRestaurantName(rel: RestaurantRef | RestaurantRef[] | null, fallbackId: string): string {
  if (!rel) return fallbackId
  if (Array.isArray(rel)) return rel[0]?.name ?? fallbackId
  return rel.name || fallbackId
}

export default function SuggestionsPage() {
  const toast = useToast()

  const { data, loading, error, reload } = useData<SuggestionRow[]>(async () => {
    const res = await supabase
      .from('suggestions')
      .select('*, restaurants(name,slug)')
      .eq('status', 'sent')
      .order('created_at', { ascending: false })
    return unwrap<SuggestionRow[]>(Promise.resolve(res))
  }, [])

  async function handleStatusChange(id: string, nextStatus: ReviewStatus) {
    try {
      const res = await supabase
        .from('suggestions')
        .update({ review_status: nextStatus })
        .eq('id', id)
      await unwrap<null>(Promise.resolve(res))
      toast('Estado actualizado')
      await reload()
    } catch (e) {
      toast(errMsg(e), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sugerencias"
        subtitle="Ideas y mejoras enviadas por los restaurantes los fines de semana."
      />

      {loading && !data && <PageLoader />}
      {error && !data && <ErrorBox message={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <Card>
          <EmptyState title="Aún no hay sugerencias" />
        </Card>
      )}

      {data && data.length > 0 && (
        <div className="space-y-3">
          {data.map((item) => (
            <Card key={item.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <Link
                      to={`/superadmin/restaurants/${item.restaurant_id}`}
                      className="font-semibold text-orange-600 hover:underline [.panel-dark_&]:text-orange-400"
                    >
                      {getRestaurantName(item.restaurants, item.restaurant_id)}
                    </Link>
                    <span className="text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
                      {fmtDate(item.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 [.panel-dark_&]:text-slate-100">
                    &ldquo;{item.message ?? ''}&rdquo;
                  </p>
                </div>

                <div className="shrink-0">
                  <label className="sr-only" htmlFor={`review-${item.id}`}>
                    Estado de revisión
                  </label>
                  <select
                    id={`review-${item.id}`}
                    value={item.review_status}
                    onChange={(e) => handleStatusChange(item.id, e.target.value as ReviewStatus)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm focus:border-orange-500 focus:outline-none [.panel-dark_&]:border-slate-700 [.panel-dark_&]:bg-slate-900 [.panel-dark_&]:text-slate-100"
                  >
                    {REVIEW_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}