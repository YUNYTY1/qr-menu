-- UNDERTY MENU · 025 · Notificaciones internas (Yape aprobado/rechazado y nuevos pedidos)

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  type text not null check (type in ('payment_approved', 'payment_rejected', 'new_order')),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 400),
  link text check (link is null or char_length(link) <= 160),
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_restaurant_unread_idx
  on public.notifications (restaurant_id, created_at desc)
  where read_at is null;

create index if not exists notifications_restaurant_created_idx
  on public.notifications (restaurant_id, created_at desc);

revoke all on public.notifications from public, anon;
grant select, update (read_at) on public.notifications to authenticated;

alter table public.notifications enable row level security;

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (public.has_restaurant_access(restaurant_id));

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated
  using (public.has_restaurant_access(restaurant_id))
  with check (public.has_restaurant_access(restaurant_id));

-- Evita que un usuario altere campos sensibles de la notificación; solo puede cambiar read_at
create or replace function public.guard_notification_update() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.restaurant_id is distinct from old.restaurant_id
     or new.branch_id is distinct from old.branch_id
     or new.type is distinct from old.type
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.link is distinct from old.link
     or new.metadata is distinct from old.metadata
     or new.created_at is distinct from old.created_at then
    raise exception 'No está permitido modificar el contenido de la notificación.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists notifications_guard_update on public.notifications;
create trigger notifications_guard_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- 1) Trigger al crearse un pedido en public.orders
create or replace function public.notify_on_new_order() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  curr text;
  bname text;
  num_label text;
  body_txt text;
begin
  select coalesce(nullif(trim(currency), ''), 'S/')
    into curr
    from public.restaurants
   where id = new.restaurant_id;

  if new.branch_id is not null then
    select name into bname from public.branches where id = new.branch_id and restaurant_id = new.restaurant_id;
  end if;

  num_label := case
    when new.daily_number is not null then '#' || new.daily_number::text || ' del día'
    when new.order_number is not null then '#' || new.order_number::text
    else 'nuevo'
  end;

  body_txt := 'Pedido ' || num_label;
  if bname is not null then
    body_txt := body_txt || ' · ' || bname;
  end if;
  if new.total is not null then
    body_txt := body_txt || ' · Total ' || coalesce(curr, 'S/') || ' ' || to_char(new.total, 'FM999999990.00');
  end if;

  insert into public.notifications (restaurant_id, branch_id, type, title, body, link, metadata)
  values (
    new.restaurant_id,
    new.branch_id,
    'new_order',
    'Nuevo pedido recibido',
    left(body_txt, 400),
    '/panel/pedidos',
    jsonb_build_object(
      'order_id', new.id,
      'order_number', new.order_number,
      'daily_number', new.daily_number,
      'branch_id', new.branch_id,
      'total', new.total
    )
  );

  return new;
end $$;

drop trigger if exists orders_notify_insert on public.orders;
create trigger orders_notify_insert
  after insert on public.orders
  for each row execute function public.notify_on_new_order();

-- 2) Trigger cuando se aprueba o rechaza una orden de pago (Yape / transferencia)
create or replace function public.notify_on_payment_order_status() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  plan_name text;
  clean_reason text;
  title_txt text;
  body_txt text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select name into plan_name from public.plans where id = new.plan_id;

  if new.status = 'paid' then
    if coalesce(new.kind, 'renewal') = 'upgrade' then
      title_txt := 'Mejora de plan aprobada';
      body_txt := 'Tu pago fue verificado y tu plan cambió' ||
                  case when plan_name is not null then ' a ' || plan_name else '' end || '.';
    elsif coalesce(new.kind, 'renewal') = 'menu_setup' then
      title_txt := 'Pago de configuración aprobado';
      body_txt := 'Tu pago por configuración de carta fue verificado.';
    else
      title_txt := 'Pago Yape aprobado';
      body_txt := 'Tu pago fue verificado y tu cuenta/plan' ||
                  case when plan_name is not null then ' (' || plan_name || ')' else '' end ||
                  ' ya está activo.';
    end if;

    insert into public.notifications (restaurant_id, type, title, body, link, metadata)
    values (
      new.restaurant_id,
      'payment_approved',
      left(title_txt, 140),
      left(body_txt, 400),
      '/panel/plan',
      jsonb_build_object(
        'payment_order_id', new.id,
        'kind', coalesce(new.kind, 'renewal'),
        'plan_id', new.plan_id
      )
    );

  elsif new.status = 'rejected' then
    clean_reason := nullif(btrim(coalesce(new.review_note, '')), '');
    title_txt := 'Pago Yape rechazado';
    body_txt := 'No se pudo validar tu comprobante.' ||
                case when clean_reason is not null then ' Motivo: ' || clean_reason else ' Revisa tu pago o escríbenos.' end;

    insert into public.notifications (restaurant_id, type, title, body, link, metadata)
    values (
      new.restaurant_id,
      'payment_rejected',
      left(title_txt, 140),
      left(body_txt, 400),
      '/panel/plan',
      jsonb_build_object(
        'payment_order_id', new.id,
        'kind', coalesce(new.kind, 'renewal'),
        'reason', clean_reason
      )
    );
  end if;

  return new;
end $$;

drop trigger if exists payment_orders_notify_status on public.payment_orders;
create trigger payment_orders_notify_status
  after update of status on public.payment_orders
  for each row execute function public.notify_on_payment_order_status();

-- Habilitar Realtime solo para esta tabla
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;