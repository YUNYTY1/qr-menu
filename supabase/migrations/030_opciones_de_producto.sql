-- UNDERTY MENU · 030 · Opciones de producto (Etapa 1)
-- Solo agrega tablas, índices, validaciones y políticas RLS. No modifica tablas existentes.

-- 1. Tabla de grupos de opciones por producto
create table if not exists public.product_option_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  selection_mode text not null default 'single',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),

  constraint product_option_groups_name_nonempty
    check (char_length(btrim(name)) > 0 and char_length(name) <= 80),
  constraint product_option_groups_selection_mode_valid
    check (selection_mode in ('single', 'multiple')),
  constraint product_option_groups_sort_order_nonneg
    check (sort_order >= 0)
);

-- 2. Tabla de opciones dentro de cada grupo
create table if not exists public.product_options (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  group_id uuid not null references public.product_option_groups(id) on delete cascade,
  name text not null,
  price_delta numeric(10,2) not null default 0,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),

  constraint product_options_name_nonempty
    check (char_length(btrim(name)) > 0 and char_length(name) <= 80),
  constraint product_options_price_delta_range
    check (price_delta >= 0 and price_delta <= 99999),
  constraint product_options_sort_order_nonneg
    check (sort_order >= 0)
);

-- 3. Índices
create index if not exists idx_product_option_groups_product
  on public.product_option_groups(product_id, sort_order, created_at);

create index if not exists idx_product_option_groups_restaurant
  on public.product_option_groups(restaurant_id);

create index if not exists idx_product_options_group
  on public.product_options(group_id, sort_order, created_at);

create index if not exists idx_product_options_restaurant
  on public.product_options(restaurant_id);

-- 4. Validaciones de integridad y límites máximos en base de datos
create or replace function public.validate_product_option_group() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  prod_restaurant_id uuid;
  grp_count int;
begin
  select p.restaurant_id into prod_restaurant_id
    from public.products p
   where p.id = new.product_id;

  if prod_restaurant_id is null then
    raise exception 'El producto indicado no existe.' using errcode = '22023';
  end if;

  if new.restaurant_id <> prod_restaurant_id then
    raise exception 'El grupo no pertenece al mismo restaurante que el producto.' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    select count(*) into grp_count
      from public.product_option_groups
     where product_id = new.product_id;

    if grp_count >= 5 then
      raise exception 'Máximo 5 grupos de opciones por producto.' using errcode = '23514';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists trg_validate_product_option_group on public.product_option_groups;
create trigger trg_validate_product_option_group
  before insert or update of restaurant_id, product_id on public.product_option_groups
  for each row execute function public.validate_product_option_group();

create or replace function public.validate_product_option() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  grp_restaurant_id uuid;
  opt_count int;
begin
  select g.restaurant_id into grp_restaurant_id
    from public.product_option_groups g
   where g.id = new.group_id;

  if grp_restaurant_id is null then
    raise exception 'El grupo de opciones indicado no existe.' using errcode = '22023';
  end if;

  if new.restaurant_id <> grp_restaurant_id then
    raise exception 'La opción no pertenece al mismo restaurante que el grupo.' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    select count(*) into opt_count
      from public.product_options
     where group_id = new.group_id;

    if opt_count >= 20 then
      raise exception 'Máximo 20 opciones por grupo.' using errcode = '23514';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists trg_validate_product_option on public.product_options;
create trigger trg_validate_product_option
  before insert or update of restaurant_id, group_id on public.product_options
  for each row execute function public.validate_product_option();

-- 5. RLS: activar y replicar patrón de tablas de restaurante
revoke all on table public.product_option_groups from anon;
revoke all on table public.product_options from anon;

alter table public.product_option_groups enable row level security;
alter table public.product_options enable row level security;

drop policy if exists product_option_groups_select on public.product_option_groups;
drop policy if exists product_option_groups_insert on public.product_option_groups;
drop policy if exists product_option_groups_update on public.product_option_groups;
drop policy if exists product_option_groups_delete on public.product_option_groups;

create policy product_option_groups_select on public.product_option_groups
  for select to authenticated
  using (public.has_restaurant_access(restaurant_id));

create policy product_option_groups_insert on public.product_option_groups
  for insert to authenticated
  with check (public.restaurant_can_write(restaurant_id));

create policy product_option_groups_update on public.product_option_groups
  for update to authenticated
  using (public.restaurant_can_write(restaurant_id))
  with check (public.restaurant_can_write(restaurant_id));

create policy product_option_groups_delete on public.product_option_groups
  for delete to authenticated
  using (public.restaurant_can_write(restaurant_id));

drop policy if exists product_options_select on public.product_options;
drop policy if exists product_options_insert on public.product_options;
drop policy if exists product_options_update on public.product_options;
drop policy if exists product_options_delete on public.product_options;

create policy product_options_select on public.product_options
  for select to authenticated
  using (public.has_restaurant_access(restaurant_id));

create policy product_options_insert on public.product_options
  for insert to authenticated
  with check (public.restaurant_can_write(restaurant_id));

create policy product_options_update on public.product_options
  for update to authenticated
  using (public.restaurant_can_write(restaurant_id))
  with check (public.restaurant_can_write(restaurant_id));

create policy product_options_delete on public.product_options
  for delete to authenticated
  using (public.restaurant_can_write(restaurant_id));