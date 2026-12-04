import { useState } from 'react'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { useData } from '@/hooks/useData'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Feedback'
import { Textarea } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { useRestaurant } from './RestaurantContext'

interface SuggestionState {
  show: boolean
  closes_at: string | null
}

const MIN_LEN = 3
const MAX_LEN = 280

export default function SuggestionPrompt() {
  const { restaurant, canWrite, isSuperadmin } = useRestaurant()
  const toast = useToast()

  const skipFetch = isSuperadmin || !canWrite

  const { data } = useData<SuggestionState | null>(
    async () => {
      if (skipFetch) return null
      try {
        const { data: rpcData, error } = await supabase.rpc('get_suggestion_state', {
          p_restaurant: restaurant.id,
        })
        if (error) return null
        return unwrap<SuggestionState>(Promise.resolve({ data: rpcData as SuggestionState, error: null }))
      } catch {
        return null
      }
    },
    [restaurant.id, skipFetch],
  )

  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [dismissing, setDismissing] = useState(false)

  if (skipFetch || hidden || !data?.show) return null

  const trimmedLen = message.trim().length
  const canSubmit = trimmedLen >= MIN_LEN && message.length <= MAX_LEN && !submitting && !dismissing

  async function handleSubmit() {
    if (!canSubmit) return
    setSubmitting(true)
    try {
      const { error } = await supabase.rpc('submit_suggestion', {
        p_restaurant: restaurant.id,
        p_message: message,
      })
      if (error) {
        await unwrap<null>(Promise.resolve({ data: null, error }))
      }
      setOpen(false)
      setMessage('')
      setHidden(true)
      toast('¡Gracias! Recibimos tu idea')
    } catch (e) {
      toast(errMsg(e), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDismiss() {
    if (submitting || dismissing) return
    setDismissing(true)
    try {
      const { error } = await supabase.rpc('dismiss_suggestion', {
        p_restaurant: restaurant.id,
      })
      if (error) {
        await unwrap<null>(Promise.resolve({ data: null, error }))
      }
      setOpen(false)
      setHidden(true)
    } catch (e) {
      toast(errMsg(e), 'error')
    } finally {
      setDismissing(false)
    }
  }

  return (
    <>
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b border-amber-200/80 bg-amber-50/90 px-4 py-2 text-xs text-slate-800 [.panel-dark_&]:border-amber-500/20 [.panel-dark_&]:bg-amber-500/10 [.panel-dark_&]:text-slate-100">
        <p className="min-w-0 flex-1 leading-snug">
          💡 ¿Qué te gustaría ver en TuCartaPe? Cuéntanos tu idea
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="sm"
            onClick={() => setOpen(true)}
            disabled={submitting || dismissing}
          >
            Escribir
          </Button>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={submitting || dismissing}
            aria-label="Descartar sugerencia"
            className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 transition hover:bg-black/5 hover:text-slate-800 disabled:opacity-50 [.panel-dark_&]:text-slate-400 [.panel-dark_&]:hover:bg-white/10 [.panel-dark_&]:hover:text-white"
          >
            ×
          </button>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => {
          if (!submitting && !dismissing) setOpen(false)
        }}
        title="Sugerencias de fin de semana"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={handleDismiss}
              loading={dismissing}
              disabled={submitting}
            >
              Ahora no
            </Button>
            <Button
              onClick={handleSubmit}
              loading={submitting}
              disabled={!canSubmit}
            >
              Enviar
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Textarea
            rows={4}
            maxLength={MAX_LEN}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Cuéntanos una sola idea o mejora que te gustaría ver"
            disabled={submitting || dismissing}
          />
          <div className="flex items-center justify-between text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
            <span>Mínimo {MIN_LEN} caracteres</span>
            <span>
              {message.length}/{MAX_LEN}
            </span>
          </div>
        </div>
      </Modal>
    </>
  )
}