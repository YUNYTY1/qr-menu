import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { Button } from '@/components/ui/Button'
import { Card, useToast } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Form'

export default function DeliveryPinCard({
  restaurantId,
  canWrite,
}: {
  restaurantId: string
  canWrite: boolean
}) {
  const toast = useToast()
  const [pin, setPin] = useState('')
  const [saving, setSaving] = useState(false)
  const [hasActivePin, setHasActivePin] = useState(false)

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!canWrite) return

    const clean = pin.trim()
    if (clean !== '' && !/^[0-9]{6}$/.test(clean)) {
      toast('El PIN debe tener exactamente 6 dígitos numéricos.')
      return
    }

    setSaving(true)
    try {
      const { error } = await supabase.rpc('set_restaurant_delivery_pin', {
        p_restaurant_id: restaurantId,
        p_pin: clean === '' ? null : clean,
      })
      if (error) throw error

      setPin('')
      if (clean === '') {
        setHasActivePin(false)
        toast('PIN de reparto desactivado.')
      } else {
        setHasActivePin(true)
        toast('PIN de 6 dígitos guardado para este restaurante.')
      }
    } catch (err) {
      toast(errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 [.panel-dark_&]:text-white">
            PIN de reparto para motorizados
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 [.panel-dark_&]:text-slate-400">
            Debe tener exactamente 6 dígitos. Se pide en cada boleta para confirmar cobro, entrega o cancelación. Por seguridad, el PIN actual no se muestra.
          </p>
        </div>
        {hasActivePin && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 [.panel-dark_&]:bg-emerald-500/15 [.panel-dark_&]:text-emerald-300">
            PIN activo (6 dígitos)
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-slate-700 [.panel-dark_&]:text-slate-200">
            Nuevo PIN (6 dígitos)
          </label>
          <Input
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="Ej.: 482910"
            value={pin}
            disabled={!canWrite || saving}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Déjalo vacío y guarda para desactivarlo.
          </p>
        </div>
        <Button type="submit" loading={saving} disabled={!canWrite}>
          Guardar PIN
        </Button>
      </form>
    </Card>
  )
}