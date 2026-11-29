-- UNDERTY MENU · 014 · Límite de productos ACTIVOS + plazo de 2 días al bajar de plan
--
-- Reglas:
--  * Solo cuentan para el límite los productos publicados (is_published = true).
--    Los ocultos se guardan y no cuentan.
--  * Al cambiar el plan de un restaurante, si tiene más productos publicados que
--    el nuevo límite, se le da un plazo de 2 días para elegir cuáles dejar activos.
--  * Si no elige a tiempo, se ocultan automáticamente los ÚLTIMOS según el orden
--    de la carta (categoría y luego producto). Nunca se borra nada.

-- 1) Plazo para elegir ---------------------------------------------------------
alter table public.subscriptions
  add column if not exists limits_grace_until timestamptz;

-- 2) Límite: cuenta solo publicados y también se valida al publicar -------------
create or replace function public.enforce_product_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int; cnt int;
begin
  if public.is_superadmin() or auth.uid() is null then return new; end if;

  -- Un producto oculto no cuenta para el límite
  if not new.is_published then return new; end if;
  -- Si ya estaba publicado, no cambia el conteo
  if tg_op = 'UPDATE' and old.is_published then return new; end if;

  mx := coalesce((public.plan_limits(new.restaurant_id)->>'max_products')::int, 30);
  if mx >= 0 then
    select count(*) into cnt from public.products
     where restaurant_id = new.restaurant_id and is_published and id <> new.id;
    if cnt >= mx then
      raise exception 'Tu plan permite hasta % productos activos. Oculta alguno o actualiza tu plan.', mx;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists products_limit on public.products;
create trigger products_limit
  before insert or update of is_published on public.products
  for each row execute function public.enforce_product_limit();

-- 3) Al cambiar el plan, iniciar (o limpiar) el plazo --------------------------
create or replace function public.subscription_plan_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int; cnt int;
begin
  if new.plan_id is not distinct from old.plan_id then return new; end if;

  select (p.limits->>'max_products')::int into mx from public.plans p where p.id = new.plan_id;
  mx := coalesce(mx, 30);

  select count(*) into cnt from public.products
   where restaurant_id = new.restaurant_id and is_published;

  if mx >= 0 and cnt > mx then
    new.limits_grace_until := now() + interval '2 days';
  else
    new.limits_grace_until := null;
  end if;
  return new;
end $$;

drop trigger if exists subscriptions_plan_changed on public.subscriptions;
create trigger subscriptions_plan_changed
  before update of plan_id on public.subscriptions
  for each row execute function public.subscription_plan_changed();

-- 4) El cliente elige qué productos dejar activos --------------------------------
create or replace function public.keep_products(p_restaurant uuid, p_keep uuid[])
returns void
language plpgsql security definer set search_path = public as $$
declare mx int; cnt int;
begin
  if not public.restaurant_can_write(p_restaurant) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  mx := coalesce((public.plan_limits(p_restaurant)->>'max_products')::int, 30);
  p_keep := coalesce(p_keep, '{}'::uuid[]);

  select count(*) into cnt from public.products
   where restaurant_id = p_restaurant and is_published and id = any(p_keep);

  if cnt = 0 then
    raise exception 'Elige al menos un producto.';
  end if;
  if mx >= 0 and cnt > mx then
    raise exception 'Tu plan permite hasta % productos activos.', mx;
  end if;

  update public.products set is_published = false
   where restaurant_id = p_restaurant and is_published and not (id = any(p_keep));

  update public.subscriptions set limits_grace_until = null
   where restaurant_id = p_restaurant;
end $$;

revoke all on function public.keep_products(uuid, uuid[]) from public, anon;
grant execute on function public.keep_products(uuid, uuid[]) to authenticated;

-- 5) Tarea automática: inicia plazos pendientes y oculta cuando venció ----------
create or replace function public.apply_product_limits() returns int
language plpgsql security definer set search_path = public as $$
declare r record; mx int; n int; hidden_total int := 0; k int;
begin
  for r in select s.restaurant_id, s.limits_grace_until from public.subscriptions s loop
    mx := coalesce((public.plan_limits(r.restaurant_id)->>'max_products')::int, 30);

    if mx < 0 then
      update public.subscriptions set limits_grace_until = null
       where restaurant_id = r.restaurant_id and limits_grace_until is not null;
      continue;
    end if;

    select count(*) into n from public.products
     where restaurant_id = r.restaurant_id and is_published;

    if n <= mx then
      -- Ya está dentro del límite: limpiar plazo si quedó alguno
      if r.limits_grace_until is not null then
        update public.subscriptions set limits_grace_until = null
         where restaurant_id = r.restaurant_id;
      end if;

    elsif r.limits_grace_until is null then
      -- Se pasa del límite y aún no tiene plazo: iniciarlo
      update public.subscriptions set limits_grace_until = now() + interval '2 days'
       where restaurant_id = r.restaurant_id;

    elsif r.limits_grace_until <= now() then
      -- Venció el plazo: ocultar los ÚLTIMOS productos según el orden de la carta
      with ordered as (
        select p.id,
               row_number() over (
                 order by c.sort_order, c.created_at, p.sort_order, p.created_at
               ) as rn
          from public.products p
          join public.categories c on c.id = p.category_id
         where p.restaurant_id = r.restaurant_id and p.is_published
      )
      update public.products set is_published = false
       where id in (select id from ordered where rn > mx);
      get diagnostics k = row_count;
      hidden_total := hidden_total + k;

      update public.subscriptions set limits_grace_until = null
       where restaurant_id = r.restaurant_id;
    end if;
  end loop;
  return hidden_total;
end $$;

-- Solo la tarea automática (o tú desde el SQL Editor) puede ejecutarla
revoke all on function public.apply_product_limits() from public, anon, authenticated;

-- 6) Programar la tarea cada hora (necesita la extensión pg_cron) ---------------
-- Si da error, activa pg_cron en Supabase: Database → Extensions → pg_cron,
-- y vuelve a ejecutar solo este bloque.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'apply-product-limits',
    '0 * * * *',
    'select public.apply_product_limits()'
  );
exception when others then
  raise notice 'pg_cron no está disponible todavía: %', sqlerrm;
end $$;

-- Pruebas rápidas (opcional, desde el SQL Editor):
--   select public.apply_product_limits();   -- inicia el plazo en restaurantes pasados del límite
--   update public.subscriptions set limits_grace_until = now() - interval '1 minute'
--     where restaurant_id = 'ID_DEL_RESTAURANTE';
--   select public.apply_product_limits();   -- oculta los últimos productos sobrantes