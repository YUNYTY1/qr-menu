import { useState } from 'react'
import { supabase, unwrap } from '@/lib/supabase'
import { errMsg } from '@/lib/errors'
import { isPhone } from '@/lib/validators'
import { parseMapLocation } from '@/lib/maps'
import { useData } from '@/hooks/useData'
import type { Branch } from '@/types'
import { Button, IconButton } from '@/components/ui/Button'
import { Card, EmptyState, ErrorBox, PageLoader, Pill, useToast } from '@/components/ui/Feedback'
import { Field, Input, Toggle } from '@/components/ui/Form'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import Icon from '@/components/ui/Icon'
import ImageUpload from '@/components/ui/ImageUpload'
import { useRestaurant } from './RestaurantContext'

const blank = {
  name: '',
  address: '',
  map_location: '',
  phone: '',
  whatsapp: '',
  image_url: null as string | null,
  is_active: true,
}

export default function BranchesManager() {
  const { restaurant, canWrite, limits, isSuperadmin } = useRestaurant()
  const toast = useToast()
  const { data, loading, error, reload } = useData(
    () => unwrap<Branch[]>(supabase.from('branches').select('*').eq('restaurant_id', restaurant.id).order('created_at')),
    [restaurant.id],
  )
  const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null)
  const [del, setDel] = useState<Branch | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const max = limits.max_branches
  const count = data?.length ?? 0
  const noExtraBranches = max === 0 && !isSuperadmin
  const reached = noExtraBranches || (max >= 0 && count >= max)

  async function save() {
    if (!edit) return
    setErr(null)
    if (noExtraBranches) return setErr('Tu plan actual no permite gestionar sucursales adicionales.')
    if (!edit.id && reached) return setErr('Has alcanzado el límite de sucursales de tu plan.')
    if (edit.name.trim().length < 2) return setErr('Ingresa el nombre de la sucursal.')
    if (edit.whatsapp && !isPhone(edit.whatsapp)) return setErr('WhatsApp inválido.')
    if (edit.map_location.trim() && !parseMapLocation(edit.map_location)) {
      return setErr('La ubicación debe ser un enlace de Google Maps o coordenadas (ej.: -12.0464, -77.0428).')
    }
    setBusy(true)
    try {
      const row = {
        name: edit.name.trim(),
        address: edit.address.trim() || null,
        map_location: edit.map_location.trim() || null,
        phone: edit.phone.trim() || null,
        whatsapp: edit.whatsapp.trim() || null,
        image_url: edit.image_url || null,
        is_active: edit.is_active,
      }
      if (edit.id) await unwrap(supabase.from('branches').update(row).eq('id', edit.id))
      else await unwrap(supabase.from('branches').insert({ ...row, restaurant_id: restaurant.id }))
      toast('Sucursal guardada')
      setEdit(null)
      reload()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Sucursales</h2>
          {noExtraBranches ? (
            <p className="text-xs text-slate-500">Tu plan incluye 1 local (el principal).</p>
          ) : (
            <p className="text-xs text-slate-500">
              {count} de {max < 0 ? 'ilimitadas' : max} permitidas por tu plan
              {isSuperadmin ? ' · Modo Superadmin' : ''}
            </p>
          )}
        </div>
        {!noExtraBranches && (
          <Button size="sm" disabled={!canWrite || reached} onClick={() => { setErr(null); setEdit({ ...blank }) }}>
            <Icon name="plus" className="h-4 w-4" /> Nueva sucursal
          </Button>
        )}
      </div>

      {noExtraBranches && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          Las sucursales adicionales están disponibles desde el plan <strong>Profesional</strong>.
          {count > 0
            ? ' Tus sucursales anteriores están guardadas, pero permanecen ocultas en la carta y bloqueadas hasta que actualices tu plan.'
            : ' Si tienes más de una sede y quieres recibir pedidos por sucursal, mejora tu plan.'}
        </div>
      )}

      {loading && <PageLoader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!noExtraBranches && data && data.length === 0 && (
        <EmptyState title="Sin sucursales" hint="Agrega sedes adicionales si manejas más de un local." />
      )}

      <div className="divide-y divide-slate-100">
        {data?.map((b, idx) => {
          const lockedByPlan = noExtraBranches || (!isSuperadmin && max >= 0 && idx >= max)
          return (
            <div key={b.id} className={`flex items-center gap-3 py-3 ${lockedByPlan ? 'opacity-60' : ''}`}>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-sm font-bold text-slate-500">
                {b.image_url ? (
                  <img src={b.image_url} alt={b.name} className="h-full w-full object-cover" />
                ) : restaurant.logo_url ? (
                  <img src={restaurant.logo_url} alt={b.name} className="h-full w-full object-cover" />
                ) : (
                  b.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-medium">
                  <span>{b.name}</span>
                  {lockedByPlan && <Pill>Oculta por plan</Pill>}
                  {!lockedByPlan && !b.is_active && <Pill>Inactiva</Pill>}
                </p>
                <p className="truncate text-sm text-slate-500">{[b.address, b.whatsapp].filter(Boolean).join(' · ')}</p>
              </div>
              {!lockedByPlan && (
                <>
                  <IconButton
                    label="Editar"
                    disabled={!canWrite}
                    onClick={() => {
                      setErr(null)
                      setEdit({
                        name: b.name,
                        address: b.address ?? '',
                        map_location: b.map_location ?? '',
                        phone: b.phone ?? '',
                        whatsapp: b.whatsapp ?? '',
                        image_url: b.image_url ?? null,
                        is_active: b.is_active,
                        id: b.id,
                      })
                    }}
                  >
                    <Icon name="edit" />
                  </IconButton>
                  <IconButton label="Eliminar" disabled={!canWrite} onClick={() => setDel(b)}>
                    <Icon name="trash" />
                  </IconButton>
                </>
              )}
            </div>
          )
        })}
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? 'Editar sucursal' : 'Nueva sucursal'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEdit(null)}>Cancelar</Button>
            <Button loading={busy} onClick={save}>Guardar</Button>
          </>
        }
      >
        {edit && (
          <>
            <ImageUpload
              restaurantId={restaurant.id}
              folder="branches"
              label="Foto de la sucursal (opcional)"
              value={edit.image_url}
              onChange={(url) => setEdit({ ...edit, image_url: url })}
              disabled={!canWrite || busy}
            />
            <Field label="Nombre">
              <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={120} />
            </Field>
            <Field label="Dirección">
              <Input value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
            </Field>
            <Field label="Ubicación en el mapa (opcional)" hint="Enlace de Google Maps o coordenadas, ej.: -12.0464, -77.0428. Si lo dejas vacío, se busca por la dirección.">
              <Input value={edit.map_location} onChange={(e) => setEdit({ ...edit, map_location: e.target.value })} maxLength={300} placeholder="https://maps.app.goo.gl/… o -12.0464, -77.0428" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Teléfono">
                <Input value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
              </Field>
              <Field label="WhatsApp" hint="Recibe los pedidos de esta sucursal">
                <Input value={edit.whatsapp} onChange={(e) => setEdit({ ...edit, whatsapp: e.target.value })} />
              </Field>
            </div>
            <Toggle checked={edit.is_active} onChange={(v) => setEdit({ ...edit, is_active: v })} label="Sucursal activa (visible en el menú)" />
            {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={!!del}
        title="Eliminar sucursal"
        message={`¿Eliminar la sucursal “${del?.name}”? Esta acción no se puede deshacer.`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          try {
            await unwrap(supabase.from('branches').delete().eq('id', del!.id))
            toast('Sucursal eliminada')
            setDel(null)
            reload()
          } catch (e) {
            toast(errMsg(e), 'error')
            setDel(null)
          }
        }}
      />
    </Card>
  )
}