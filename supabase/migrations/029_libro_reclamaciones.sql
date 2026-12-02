-- 029 · Libro de Reclamaciones virtual
-- Cualquier visitante puede ENVIAR un reclamo (solo mediante la función). Solo el superadmin los ve y los responde.

create sequence if not exists public.complaint_number_seq;

create table if not exists public.complaints (
  id            uuid primary key default gen_random_uuid(),
  number        integer not null default nextval('public.complaint_number_seq'),
  created_at    timestamptz not null default now(),
  kind          text not null check (kind in ('reclamo', 'queja')),
  consumer_name text not null check (char_length(consumer_name) between 3 and 120),
  doc_type      text not null check (doc_type in ('DNI', 'CE', 'Pasaporte', 'RUC')),
  doc_number    text not null check (char_length(doc_number) between 5 and 20),
  address       text not null check (char_length(address) between 5 and 200),
  phone         text check (phone is null or char_length(phone) <= 20),
  email         text not null check (char_length(email) between 5 and 120),
  is_minor      boolean not null default false,
  guardian_name text check (guardian_name is null or char_length(guardian_name) <= 120),
  good_type     text not null check (good_type in ('producto', 'servicio')),
  amount        numeric(10, 2) check (amount is null or amount >= 0),
  good_description text not null check (char_length(good_description) between 3 and 300),
  detail        text not null check (char_length(detail) between 10 and 2000),
  request       text not null check (char_length(request) between 5 and 1000),
  status        text not null default 'pendiente' check (status in ('pendiente', 'respondido')),
  response      text check (response is null or char_length(response) <= 3000),
  responded_at  timestamptz
);

alter table public.complaints enable row level security;

revoke all on table public.complaints from anon, authenticated;
grant select on public.complaints to authenticated;
grant update (status, response, responded_at) on public.complaints to authenticated;

create policy complaints_select on public.complaints
  for select to authenticated using (public.is_superadmin());
create policy complaints_update on public.complaints
  for update to authenticated using (public.is_superadmin()) with check (public.is_superadmin());

create or replace function public.submit_complaint(
  p_kind text, p_name text, p_doc_type text, p_doc_number text, p_address text,
  p_phone text, p_email text, p_is_minor boolean, p_guardian text,
  p_good_type text, p_amount numeric, p_good_description text, p_detail text, p_request text
) returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name  text := btrim(coalesce(p_name, ''));
  v_doc   text := btrim(coalesce(p_doc_number, ''));
  n int; r public.complaints%rowtype;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Ingresa un correo válido.'; end if;
  if char_length(v_name) < 3 then raise exception 'Escribe tu nombre completo.'; end if;
  if char_length(v_doc) < 5 then raise exception 'Ingresa un número de documento válido.'; end if;
  if coalesce(p_is_minor, false) and char_length(btrim(coalesce(p_guardian, ''))) < 3 then
    raise exception 'Si eres menor de edad, escribe el nombre de tu padre, madre o tutor.';
  end if;

  -- Freno contra abuso
  select count(*) into n from public.complaints where email = v_email and created_at > now() - interval '1 hour';
  if n >= 3 then raise exception 'Ya enviaste varios reclamos. Espera un momento antes de enviar otro.'; end if;
  select count(*) into n from public.complaints where created_at > now() - interval '10 minutes';
  if n >= 30 then raise exception 'Hay muchas solicitudes en este momento. Inténtalo en unos minutos.'; end if;

  insert into public.complaints (
    kind, consumer_name, doc_type, doc_number, address, phone, email, is_minor, guardian_name,
    good_type, amount, good_description, detail, request
  ) values (
    p_kind, v_name, p_doc_type, v_doc, btrim(coalesce(p_address, '')),
    nullif(btrim(coalesce(p_phone, '')), ''), v_email, coalesce(p_is_minor, false),
    case when coalesce(p_is_minor, false) then nullif(btrim(coalesce(p_guardian, '')), '') end,
    p_good_type, p_amount, btrim(coalesce(p_good_description, '')),
    btrim(coalesce(p_detail, '')), btrim(coalesce(p_request, ''))
  ) returning * into r;

  return jsonb_build_object('id', r.id, 'number', r.number, 'created_at', r.created_at);
end $$;

revoke all on function public.submit_complaint(text, text, text, text, text, text, text, boolean, text, text, numeric, text, text, text) from public;
grant execute on function public.submit_complaint(text, text, text, text, text, text, text, boolean, text, text, numeric, text, text, text) to anon, authenticated;

-- DESHACER:
--   drop function if exists public.submit_complaint(text, text, text, text, text, text, text, boolean, text, text, numeric, text, text, text);
--   drop table if exists public.complaints;
--   drop sequence if exists public.complaint_number_seq;