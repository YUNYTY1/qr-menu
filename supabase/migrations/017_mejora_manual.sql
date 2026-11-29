-- UNDERTY MENU · 017 · Mejora de plan con comprobante (Yape / Plin / transferencia)
-- Requiere haber ejecutado antes 016_mejora_de_plan.sql
--
-- Flujo:
--  1. El cliente (con suscripción activa) envía el comprobante de la mejora: create_manual_upgrade_order.
--     El monto lo calcula la base de datos: precio del plan nuevo - precio del plan actual.
--  2. El superadmin la aprueba en "Pagos" (approve_payment_order -> fulfill_order).
--  3. Se cambia el plan; la fecha de vencimiento NO cambia.

-- 1) El cliente envía el comprobante de la mejora --------------------------------
create or replace function public.create_manual_upgrade_order(
  p_restaurant uuid,
  p_plan uuid,
  p_proof_path text,
  p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s public.subscriptions%rowtype;
  cur public.plans%rowtype;
  tgt public.plans%rowtype;
  amt numeric;
  new_id uuid;
begin
  if not public.has_restaurant_access(p_restaurant) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if coalesce(trim(p_proof_path), '') = '' then
    raise exception 'Falta el comprobante de pago.';
  end if;

  select * into s from public.subscriptions where restaurant_id = p_restaurant;
  if s.id is null then
    raise exception 'No se encontró tu suscripción.';
  end if;

  -- Solo se puede mejorar con la suscripción activa y vigente
  if coalesce(public.effective_status(p_restaurant), 'pendiente') <> 'activo' then
    raise exception 'Solo puedes mejorar tu plan mientras tu suscripción esté activa.';
  end if;

  select * into cur from public.plans where id = s.plan_id;
  select * into tgt from public.plans where id = p_plan and is_active;
  if cur.id is null or tgt.id is null or tgt.id = cur.id or tgt.price <= cur.price then
    raise exception 'Elige un plan superior al que tienes.';
  end if;

  -- Una sola mejora en revisión a la vez
  if exists (
    select 1 from public.payment_orders
     where restaurant_id = p_restaurant and kind = 'upgrade' and status = 'pending'
  ) then
    raise exception 'Ya tienes una mejora en revisión. Te avisaremos apenas la confirmemos.';
  end if;

  -- Cobro fijo: la diferencia de precio entre planes (ej. 50 - 40 = 10)
  amt := round((tgt.price - cur.price)::numeric, 2);
  if amt <= 0 then
    raise exception 'No se pudo calcular el monto de la mejora.';
  end if;

  insert into public.payment_orders
    (restaurant_id, subscription_id, plan_id, months, amount, provider, status, proof_path, note, created_by, kind)
  values
    (p_restaurant, s.id, tgt.id, 1, amt, 'manual', 'pending', p_proof_path, nullif(trim(coalesce(p_note, '')), ''), auth.uid(), 'upgrade')
  returning id into new_id;

  return new_id;
end $$;

revoke all on function public.create_manual_upgrade_order(uuid, uuid, text, text) from public, anon;
grant execute on function public.create_manual_upgrade_order(uuid, uuid, text, text) to authenticated;

-- 2) Aprobar: si es una mejora que ya no se puede aplicar, avisar en vez de fingir éxito -----
create or replace function public.approve_payment_order(p_order uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare k text; st text;
begin
  if not public.is_superadmin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  perform public.fulfill_order(p_order, 'Yape / Transferencia', null);

  select kind, status::text into k, st from public.payment_orders where id = p_order;
  if k = 'upgrade' and st <> 'paid' then
    -- Al lanzar el error se deshace todo y la orden sigue pendiente para que la rechaces con un motivo
    raise exception 'No se pudo aplicar la mejora: la suscripción ya no está activa o ya tiene ese plan. Rechaza el pago e indica el motivo.';
  end if;

  update public.payment_orders set reviewed_by = auth.uid() where id = p_order;
end $function$;