-- UNDERTY MENU · 016 · Mejora de plan a mitad de ciclo
--
-- Reglas:
--  * El cliente con suscripción ACTIVA puede pasar a un plan superior pagando la diferencia
--    de precio entre planes (ej. 50 - 40 = S/ 10), sin importar cuántos días falten.
--  * La fecha de vencimiento NO cambia. Solo cambia el plan.
--  * En la siguiente renovación se cobra el precio del plan nuevo.
--  * El monto lo calcula la función create-checkout en el servidor.

-- 1) Tipo de orden: renovación (lo de siempre) o mejora ---------------------------
alter table public.payment_orders
  add column if not exists kind text not null default 'renewal';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payment_orders_kind_check') then
    alter table public.payment_orders
      add constraint payment_orders_kind_check check (kind in ('renewal', 'upgrade'));
  end if;
end $$;

-- 2) Acreditar una orden: ahora entiende las mejoras ------------------------------
create or replace function public.fulfill_order(p_order uuid, p_method text, p_ref text default null::text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare o public.payment_orders%rowtype; s public.subscriptions%rowtype;
        today date := public.today_lima(); base date;
begin
  select * into o from public.payment_orders where id = p_order for update;
  if not found then raise exception 'Orden no encontrada'; end if;
  if o.status = 'paid' then return false; end if;           -- ya acreditada: no se repite
  if o.status <> 'pending' then raise exception 'La orden no está pendiente'; end if;
  select * into s from public.subscriptions where id = o.subscription_id for update;

  -- MEJORA DE PLAN: cambia solo el plan, la fecha de vencimiento se queda igual
  if o.kind = 'upgrade' then
    if not (s.status = 'activo' and s.end_date is not null and s.end_date >= today)
       or s.plan_id = o.plan_id then
      -- La suscripción ya no estaba activa (o ya tenía ese plan): no se aplica y se deja
      -- la orden marcada para revisarla a mano (por ejemplo, para devolver el pago).
      update public.payment_orders set
        status = 'rejected',
        paid_at = now(),
        external_id = coalesce(p_ref, external_id),
        review_note = 'No se pudo aplicar la mejora automáticamente. Escríbenos y lo resolvemos.'
      where id = o.id;
      return false;
    end if;

    update public.subscriptions set plan_id = o.plan_id where id = s.id;

    insert into public.subscription_payments (subscription_id, restaurant_id, amount, type, method, note, paid_at)
    values (s.id, o.restaurant_id, o.amount, 'otro', p_method,
            'Mejora de plan' || coalesce(' · ' || p_ref, ''), today);

    update public.payment_orders set
      status = 'paid', paid_at = now(), external_id = coalesce(p_ref, external_id)
    where id = o.id;
    return true;
  end if;

  -- RENOVACIÓN (igual que antes)
  base := case when s.status = 'activo' and s.end_date is not null and s.end_date >= today then s.end_date else today end;
  update public.subscriptions set
    plan_id = o.plan_id,
    start_date = case when base = today then today else s.start_date end,
    end_date = (base + make_interval(months => o.months))::date,
    status = 'activo'
  where id = s.id;
  insert into public.subscription_payments (subscription_id, restaurant_id, amount, type, method, note, paid_at)
  values (s.id, o.restaurant_id, o.amount, 'mensualidad', p_method, p_ref, today);
  update public.payment_orders set status = 'paid', paid_at = now(), external_id = coalesce(p_ref, external_id) where id = o.id;
  return true;
end $function$;

-- Prueba rápida opcional (desde el SQL Editor), cambiando los IDs por los reales:
--   insert into public.payment_orders (restaurant_id, subscription_id, plan_id, months, amount, provider, kind)
--   values ('ID_RESTAURANTE', 'ID_SUSCRIPCION', 'ID_PLAN_SUPERIOR', 1, 10, 'mercadopago', 'upgrade')
--   returning id;
--   select public.fulfill_order('ID_DE_LA_ORDEN', 'Prueba', 'ref-prueba');
--   select plan_id, start_date, end_date from public.subscriptions where id = 'ID_SUSCRIPCION';
--   -- El plan cambia y end_date queda igual.