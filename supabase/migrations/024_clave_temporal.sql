-- 023 · Obligar a cambiar la clave temporal
alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

-- Cuando la contraseña cambia de verdad, el servidor quita la marca
create or replace function public.clear_must_change_password()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set must_change_password = false where id = new.id;
  return new;
end $$;

revoke all on function public.clear_must_change_password() from public, anon, authenticated;

drop trigger if exists on_password_changed on auth.users;
create trigger on_password_changed
after update of encrypted_password on auth.users
for each row
when (old.encrypted_password is distinct from new.encrypted_password)
execute function public.clear_must_change_password();

-- DESHACER (primero vuelve a la función y al código anteriores):
--   drop trigger if exists on_password_changed on auth.users;
--   drop function if exists public.clear_must_change_password();
--   alter table public.profiles drop column if exists must_change_password;