-- UNDERTY MENU · 019 · Sesión única: reclamar y liberar la sesión desde el servidor
--
-- Problema (auditoría H1): el navegador intentaba actualizar profiles.active_session_id directamente,
-- pero la política de UPDATE de profiles solo permite al superadmin. Para los demás usuarios la
-- actualización no hacía nada (y sin avisar), así que la sesión única no funcionaba.
--
-- Solución: dos funciones que SOLO tocan el perfil del usuario autenticado (auth.uid()).
-- No aceptan un id de usuario desde el navegador.
--
-- Esta migración solo CREA dos funciones nuevas. No cambia datos, tablas ni permisos existentes.

-- 1) Reclamar la sesión: este dispositivo pasa a ser la sesión activa -------------------
create or replace function public.claim_active_session(p_session text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;
  if p_session is null or char_length(p_session) not between 8 and 100 then
    raise exception 'Identificador de sesión inválido';
  end if;

  update public.profiles
     set active_session_id = p_session
   where id = auth.uid();
end $$;

-- 2) Liberar la sesión: solo si todavía es la de este dispositivo -----------------------
-- (así, cerrar sesión en un dispositivo viejo no libera la sesión de otro más nuevo)
create or replace function public.release_active_session(p_session text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;

  update public.profiles
     set active_session_id = null
   where id = auth.uid()
     and active_session_id = p_session;
end $$;

-- 3) Permisos: solo usuarios con sesión pueden ejecutarlas ----------------------------------
revoke all on function public.claim_active_session(text) from public, anon;
revoke all on function public.release_active_session(text) from public, anon;
grant execute on function public.claim_active_session(text) to authenticated;
grant execute on function public.release_active_session(text) to authenticated;

-- ============================================================================
-- DESHACER (solo si necesitas revertir esta migración):
--   drop function if exists public.claim_active_session(text);
--   drop function if exists public.release_active_session(text);
-- ============================================================================