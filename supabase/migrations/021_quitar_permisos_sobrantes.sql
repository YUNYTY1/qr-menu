-- 021 · Quita permisos sobrantes a los usuarios con sesión
revoke truncate, references, trigger on
  public.ai_imports, public.billing_settings, public.branches, public.categories,
  public.menu_visits, public.payment_orders, public.plans, public.products,
  public.profiles, public.promotions, public.restaurant_themes,
  public.restaurant_users, public.restaurants, public.subscription_payments,
  public.subscriptions
from authenticated;