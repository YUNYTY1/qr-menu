import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { Button } from '@/components/ui/Button'
import { Card, useToast } from '@/components/ui/Feedback'
import { Field, Input } from '@/components/ui/Form'

export default function DeliveryPinCard({
  restaurantId,
  disabled,
}: {
  restaurantId: string
  disabled?: boolean
}) {
  const toast = useToast()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const clean = pin.trim()
    if (clean && !/^[0-9]{4,8}$/.test(clean)) {
      return setErr('Ingresa entre 4 y 8 números (o déjalo vacío para desactivar el PIN).')
    }
    setBusy(true)
    try {
      const { error } = await supabase.rpc('set_restaurant_delivery_pin', {
        p_restaurant_id: restaurantId,
        p_pin: clean || null,
      })
      if (error) throw error
      setPin('')
      toast(clean ? 'PIN de reparto actualizado' : 'PIN de reparto desactivado')
    } catch (e2) {
      setErr(errMsg(e2))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSave}>
      <Card className="space-y-4">
        <div>
          <h2 className="font-semibold">PIN de reparto para motorizados</h2>
          <p className="text-xs text-slate-500">
            Permite que tus motorizados confirmen cobro, entrega o cancelación desde la boleta sin acceder al panel. Por seguridad, el PIN actual no se muestra.
          </p>
        </div>
        <Field label="Nuevo PIN (4 a 8 dígitos)" hint="Déjalo vacío y guarda para desactivarlo.">
          <Input
            type="password"
            inputMode="numeric"
            maxLength={8}
            placeholder="Ej.: 4829"
            value={pin}
            disabled={disabled}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button type="submit" loading={busy} disabled={disabled}>
          Guardar PIN
        </Button>
      </Card>
    </form>
  )
}