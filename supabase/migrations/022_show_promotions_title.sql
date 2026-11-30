alter table public.restaurant_themes
  add column if not exists show_promotions_title boolean not null default false;

notify pgrst, 'reload schema';