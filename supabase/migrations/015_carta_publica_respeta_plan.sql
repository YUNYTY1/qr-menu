-- UNDERTY MENU · 015 · La carta pública respeta el límite del plan al instante
--
-- Problema: tras bajar de plan, mientras el dueño no elige sus productos, la carta
-- pública seguía mostrando todos los productos publicados (por ejemplo 50 con un límite de 30).
--
-- Solución: la carta pública nunca devuelve más productos que el límite del plan.
-- Si hay de más, muestra los PRIMEROS según el orden de la carta (categoría y luego producto).
-- No se cambia ni se borra ningún dato: cuando el dueño elige, se muestran los que eligió.
--
-- Cómo lo hace sin tocar tu función actual: la renombra a get_public_menu_raw
-- y crea una nueva get_public_menu que la llama y recorta los productos.
-- (Si en el futuro cambias la lógica del menú, edita get_public_menu_raw.)

-- 1) Renombrar la función actual (solo una vez) --------------------------------
do $$
begin
  if not exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'get_public_menu_raw'
  ) then
    alter function public.get_public_menu(text) rename to get_public_menu_raw;
  end if;
end $$;

-- La versión "raw" ya no debe ser llamable desde fuera
revoke all on function public.get_public_menu_raw(text) from public, anon, authenticated;

-- 2) Nueva get_public_menu: llama a la anterior y recorta los productos --------
create or replace function public.get_public_menu(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  res jsonb;
  rid uuid;
  mx int;
  capped jsonb;
begin
  res := public.get_public_menu_raw(p_slug);

  -- Menú inexistente o no disponible: devolver tal cual
  if res is null or coalesce((res->>'available')::boolean, false) = false then
    return res;
  end if;

  rid := nullif(res->'restaurant'->>'id', '')::uuid;
  if rid is null then
    return res;
  end if;

  mx := coalesce((public.plan_limits(rid)->>'max_products')::int, 30);

  -- Ilimitado, o dentro del límite: devolver tal cual
  if mx < 0 or jsonb_array_length(coalesce(res->'products', '[]'::jsonb)) <= mx then
    return res;
  end if;

  -- Se pasa del límite: quedarse con los primeros según el orden de la carta
  select coalesce(jsonb_agg(t.prod order by t.cpos, t.ppos), '[]'::jsonb)
    into capped
    from (
      select p.value as prod,
             coalesce(c.ord, 999999) as cpos,
             p.ord as ppos
        from jsonb_array_elements(res->'products') with ordinality as p(value, ord)
        left join jsonb_array_elements(coalesce(res->'categories', '[]'::jsonb)) with ordinality as c(value, ord)
               on c.value->>'id' = p.value->>'category_id'
       order by coalesce(c.ord, 999999), p.ord
       limit mx
    ) t;

  return jsonb_set(res, '{products}', capped);
end $$;

revoke all on function public.get_public_menu(text) from public;
grant execute on function public.get_public_menu(text) to anon, authenticated;

-- Prueba rápida (cambia el slug por el de tu restaurante):
--   select jsonb_array_length(public.get_public_menu('tu-slug')->'products');