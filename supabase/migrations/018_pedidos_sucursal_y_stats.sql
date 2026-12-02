-- UNDERTY MENU · 018 · Pedidos con sucursal y número del día + estadísticas de pedidos
--
--  * orders.branch_id     -> sucursal a la que se hizo el pedido (NULL = sin sucursal / pedidos antiguos)
--  * orders.daily_number  -> número de pedido del día: se reinicia cada día (hora de Lima) y es
--                            por sucursal; si el pedido no tiene sucursal, cuenta por restaurante.
--  * create_order         -> ahora recibe y valida la sucursal (parámetro opcional p_branch).
--  * get_order_ticket     -> la boleta muestra el número del día y la sucursal.
--  * get_orders_stats     -> total de pedidos, pedidos por día y por sucursal (para Estadísticas).

-- 1) Columnas nuevas -------------------------------------------------------------
alter table public.orders
  add column if not exists branch_id uuid references public.branches(id) on delete set null;
alter table public.orders
  add column if not exists daily_number int;

create index if not exists orders_restaurant_created_idx
  on public.orders (restaurant_id, created_at desc);
create index if not exists orders_branch_idx
  on public.orders (restaurant_id, branch_id, created_at desc);

-- 2) Pedidos que ya existen: numerarlos por día (en orden de llegada) -------------------
update public.orders o
   set daily_number = x.rn
  from (
    select id,
           row_number() over (
             partition by restaurant_id, (created_at at time zone 'America/Lima')::date
             order by created_at, order_number
           ) as rn
      from public.orders
  ) x
 where o.id = x.id and o.daily_number is null;

-- 3) create_order con sucursal y número del día --------------------------------------
-- Se elimina la versión anterior (12 parámetros) para que no haya dos funciones con el mismo nombre.
drop function if exists public.create_order(
  uuid, text, text, text, text, text, double precision, double precision, text, text, text, jsonb
);

create or replace function public.create_order(
  p_restaurant uuid, p_customer_name text, p_customer_phone text, p_delivery_type text,
  p_address text, p_reference text, p_latitude double precision, p_longitude double precision,
  p_payment_method text, p_cash_amount text, p_notes text, p_items jsonb,
  p_branch uuid default null
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  st public.subscription_status;
  name_ text := btrim(coalesce(p_customer_name, ''));
  phone_ text := nullif(btrim(coalesce(p_customer_phone, '')), '');
  addr text := nullif(btrim(coalesce(p_address, '')), '');
  ref_ text := nullif(btrim(coalesce(p_reference, '')), '');
  note_ text := nullif(btrim(coalesce(p_notes, '')), '');
  cash_ text := nullif(btrim(coalesce(p_cash_amount, '')), '');
  digits int;
  it jsonb; pid uuid; q int; prod record; promo record;
  lines jsonb := '[]'::jsonb; total_ numeric := 0; n int;
  oid uuid; onum int; dnum int;
  t date := public.today_lima();
  day_start timestamptz;
  promos_ok boolean;
begin
  perform 1 from public.restaurants where id = p_restaurant;
  if not found then raise exception 'Restaurante no encontrado.'; end if;
  st := coalesce(public.effective_status(p_restaurant), 'pendiente');
  if st not in ('activo', 'pendiente') then
    raise exception 'Este restaurante no está recibiendo pedidos en este momento.';
  end if;

  -- Fuera de horario: no se reciben pedidos. Sin horario configurado (NULL) no se bloquea.
  if public.restaurant_is_open(p_restaurant) is false then
    raise exception 'El local está cerrado en este momento. Podrás hacer tu pedido cuando abra.';
  end if;

  -- La sucursal (si viene) debe ser de este restaurante y estar activa
  if p_branch is not null then
    perform 1 from public.branches
     where id = p_branch and restaurant_id = p_restaurant and is_active;
    if not found then raise exception 'La sucursal elegida no está disponible.'; end if;
  end if;

  if p_delivery_type not in ('delivery', 'pickup') then raise exception 'Modalidad de entrega inválida.'; end if;
  if p_payment_method not in ('yape_plin', 'efectivo', 'tarjeta') then raise exception 'Método de pago inválido.'; end if;
  if char_length(name_) < 2 or char_length(name_) > 80 then raise exception 'Escribe tu nombre y apellido.'; end if;
  if phone_ is not null and char_length(phone_) > 20 then raise exception 'El celular es demasiado largo.'; end if;
  digits := char_length(regexp_replace(coalesce(phone_, ''), '\D', '', 'g'));

  if p_delivery_type = 'delivery' then
    if digits < 7 then raise exception 'Ingresa un celular válido para el delivery.'; end if;
    if coalesce(char_length(addr), 0) < 4 and (p_latitude is null or p_longitude is null) then
      raise exception 'Ingresa tu dirección o comparte tu ubicación.';
    end if;
    if p_latitude is not null and (p_latitude not between -90 and 90) then raise exception 'Ubicación inválida.'; end if;
    if p_longitude is not null and (p_longitude not between -180 and 180) then raise exception 'Ubicación inválida.'; end if;
  else
    addr := null; ref_ := null; p_latitude := null; p_longitude := null;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 40 then
    raise exception 'Tu pedido está vacío.';
  end if;

  promos_ok := coalesce((public.plan_limits(p_restaurant)->>'promotions')::boolean, false);

  for it in select value from jsonb_array_elements(p_items) loop
    begin
      pid := (it->>'id')::uuid;
      q := (it->>'qty')::int;
    exception when others then
      raise exception 'Pedido inválido. Vuelve a armarlo.';
    end;
    if q < 1 or q > 99 then raise exception 'Cantidad inválida.'; end if;

    if coalesce(it->>'kind', 'product') = 'promo' then
      -- Promoción: nombre, precio e imagen salen de la base de datos
      select pr.title, pr.price, pr.image_url into promo
      from public.promotions pr
      where pr.id = pid and pr.restaurant_id = p_restaurant and pr.is_active
        and pr.price is not null and promos_ok
        and (pr.starts_at is null or pr.starts_at <= t)
        and (pr.ends_at is null or pr.ends_at >= t);
      if not found then raise exception 'Una promoción de tu pedido ya no está disponible. Actualiza la página.'; end if;
      lines := lines || jsonb_build_object('id', pid, 'name', promo.title, 'price', promo.price, 'qty', q, 'image_url', promo.image_url, 'kind', 'promo');
      total_ := total_ + promo.price * q;
    else
      select p.name, p.price, p.image_url, p.is_available into prod
      from public.products p
      join public.categories c on c.id = p.category_id and c.restaurant_id = p.restaurant_id
      where p.id = pid and p.restaurant_id = p_restaurant and p.is_published and c.is_visible;
      if not found then raise exception 'Un producto de tu pedido ya no está disponible. Actualiza la página.'; end if;
      if not prod.is_available then raise exception '“%” está agotado.', prod.name; end if;
      lines := lines || jsonb_build_object('id', pid, 'name', prod.name, 'price', prod.price, 'qty', q, 'image_url', prod.image_url);
      total_ := total_ + prod.price * q;
    end if;
  end loop;

  -- Freno contra abuso
  select count(*) into n from public.orders where restaurant_id = p_restaurant and created_at > now() - interval '1 minute';
  if n >= 30 then raise exception 'Hay muchos pedidos en este momento. Inténtalo en un minuto.'; end if;
  if phone_ is not null then
    select count(*) into n from public.orders
     where restaurant_id = p_restaurant and customer_phone = phone_ and created_at > now() - interval '10 minutes';
    if n >= 5 then raise exception 'Ya enviaste varios pedidos. Espera unos minutos.'; end if;
  end if;

  -- Numeración: se bloquea por restaurante para que dos pedidos simultáneos no repitan número
  perform pg_advisory_xact_lock(hashtextextended(p_restaurant::text, 0));

  -- Correlativo del restaurante (no se reinicia)
  select coalesce(max(order_number), 0) + 1
    into onum
    from public.orders
   where restaurant_id = p_restaurant;

  -- Número del día: se reinicia a medianoche (hora de Lima) y es por sucursal
  day_start := (t::timestamp) at time zone 'America/Lima';
  select coalesce(max(daily_number), 0) + 1
    into dnum
    from public.orders
   where restaurant_id = p_restaurant
     and branch_id is not distinct from p_branch
     and created_at >= day_start
     and created_at < day_start + interval '1 day';

  insert into public.orders (
    restaurant_id, order_number, daily_number, branch_id, customer_name, customer_phone, delivery_type,
    address, reference, latitude, longitude, payment_method, cash_amount, notes, items, total
  )
  values (
    p_restaurant, onum, dnum, p_branch, name_, phone_, p_delivery_type,
    left(addr, 160), left(ref_, 120), p_latitude, p_longitude, p_payment_method,
    case when p_payment_method = 'efectivo' then left(cash_, 12) else null end,
    left(note_, 300), lines, total_
  )
  returning id, order_number into oid, onum;

  return jsonb_build_object(
    'id', oid, 'order_number', onum, 'daily_number', dnum, 'branch_id', p_branch,
    'total', total_, 'items', lines
  );
end $function$;

-- Los clientes de la carta no tienen sesión: la función debe poder llamarse como anónimo
revoke all on function public.create_order(
  uuid, text, text, text, text, text, double precision, double precision, text, text, text, jsonb, uuid
) from public;
grant execute on function public.create_order(
  uuid, text, text, text, text, text, double precision, double precision, text, text, text, jsonb, uuid
) to anon, authenticated;

-- 4) La boleta muestra el número del día y la sucursal -------------------------------
create or replace function public.get_order_ticket(p_id uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object(
    'id', o.id, 'order_number', o.order_number, 'daily_number', o.daily_number,
    'branch', b.name, 'customer_name', o.customer_name,
    'customer_phone', o.customer_phone, 'delivery_type', o.delivery_type, 'address', o.address,
    'reference', o.reference, 'latitude', o.latitude, 'longitude', o.longitude,
    'payment_method', o.payment_method, 'cash_amount', o.cash_amount, 'notes', o.notes,
    'items', o.items, 'total', o.total, 'created_at', o.created_at,
    'restaurant', jsonb_build_object('name', r.name, 'currency', r.currency, 'logo_url', r.logo_url))
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  left join public.branches b on b.id = o.branch_id
  where o.id = p_id and o.created_at > now() - interval '60 days';
$function$;

-- 5) Estadísticas de pedidos ---------------------------------------------------------
create or replace function public.get_orders_stats(p_restaurant uuid, p_days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t date := public.today_lima(); since date; lim jsonb; branch_ok boolean;
begin
  if not public.has_restaurant_access(p_restaurant) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  lim := public.plan_limits(p_restaurant);
  if not public.is_superadmin() and not coalesce((lim->>'stats')::boolean, false) then
    raise exception 'Tu plan no incluye estadísticas.';
  end if;
  branch_ok := public.is_superadmin() or coalesce((lim->>'branch_stats')::boolean, false);
  p_days := least(greatest(coalesce(p_days, 30), 1), 365);
  since := t - (p_days - 1);

  return jsonb_build_object(
    'days', p_days,
    'total', (
      select count(*) from public.orders o
       where o.restaurant_id = p_restaurant
         and o.status not in ('cancelled', 'canceled')
         and (o.created_at at time zone 'America/Lima')::date >= since
    ),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('date', since + g.i, 'orders', coalesce(v.c, 0)) order by g.i), '[]'::jsonb)
        from generate_series(0, p_days - 1) as g(i)
        left join (
          select (o.created_at at time zone 'America/Lima')::date as d, count(*) as c
            from public.orders o
           where o.restaurant_id = p_restaurant
             and o.status not in ('cancelled', 'canceled')
           group by 1
        ) v on v.d = since + g.i
    ),
    'by_branch', case when branch_ok then (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.orders desc), '[]'::jsonb) from (
        select coalesce(b.name, 'Sin sucursal') as name, count(*) as orders
          from public.orders o
          left join public.branches b on b.id = o.branch_id
         where o.restaurant_id = p_restaurant
           and o.status not in ('cancelled', 'canceled')
           and (o.created_at at time zone 'America/Lima')::date >= since
         group by coalesce(b.name, 'Sin sucursal')
      ) x
    ) else '[]'::jsonb end,
    'branch_stats_enabled', branch_ok
  );
end $$;

revoke all on function public.get_orders_stats(uuid, int) from public, anon;
grant execute on function public.get_orders_stats(uuid, int) to authenticated;  