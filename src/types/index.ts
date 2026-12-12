export type SubStatus = 'activo' | 'pendiente' | 'vencido' | 'suspendido' | 'cancelado'

export interface PlanLimits {
  max_products: number // -1 = ilimitado
  max_branches: number // -1 = ilimitado
  advanced_theme: boolean
  promotions: boolean
  stats: boolean
  branch_stats: boolean
}

export interface Plan {
  id: string
  code: string
  name: string
  price: number
  setup_fee: number
  limits: PlanLimits
  is_active: boolean
}

export interface HourRow { label: string; value: string }
export interface Socials { instagram?: string; facebook?: string; tiktok?: string; website?: string }
/** Franja de horario: days 0 = domingo ... 6 = sábado; open/close en "HH:MM" (24 h). */
export interface ScheduleSlot { days: number[]; open: string; close: string }

export interface DeliveryZone {
  id: string
  name: string
  price: number
}

export interface Restaurant {
  id: string
  slug: string
  name: string
  description: string | null
  address: string | null
  /** Enlace de Google Maps o coordenadas "lat, lng" (opcional) */
  map_location?: string | null
  phone: string | null
  whatsapp: string | null
  currency: string
  logo_url: string | null
  cover_url: string | null
  hours: HourRow[]
  socials: Socials
  cuisine?: string | null
  city?: string | null
  delivery_time?: string | null
  timezone?: string
  schedule?: ScheduleSlot[]
  delivery_enabled?: boolean
  pickup_enabled?: boolean
  delivery_zones_enabled?: boolean
  delivery_zones?: DeliveryZone[]
  created_at: string
}

export type PublicRestaurant = Pick<Restaurant,
  'id' | 'slug' | 'name' | 'description' | 'address' | 'map_location' | 'phone' | 'whatsapp' | 'currency' | 'logo_url' | 'cover_url' | 'hours' | 'socials'
  | 'cuisine' | 'city' | 'delivery_time' | 'timezone' | 'schedule'
  | 'delivery_enabled' | 'pickup_enabled' | 'delivery_zones_enabled' | 'delivery_zones'>

export interface Subscription {
  id: string
  restaurant_id: string
  plan_id: string
  status: SubStatus
  start_date: string | null
  end_date: string | null
  notes: string | null
  limits_grace_until?: string | null
  plans?: Plan | null
}

export interface Payment {
  id: string
  subscription_id: string
  restaurant_id: string
  amount: number
  type: 'configuracion' | 'mensualidad' | 'otro'
  method: string | null
  note: string | null
  paid_at: string
}

export interface Branch {
  id: string
  restaurant_id: string
  name: string
  address: string | null
  /** Enlace de Google Maps o coordenadas "lat, lng" (opcional) */
  map_location?: string | null
  phone: string | null
  whatsapp: string | null
  image_url?: string | null
  is_active: boolean
}

export interface Category {
  id: string
  restaurant_id: string
  name: string
  image_url: string | null
  sort_order: number
  is_visible: boolean
}

export type OptionSelectionMode = 'single' | 'multiple'

export interface ProductOption {
  id: string
  restaurant_id: string
  group_id: string
  name: string
  price_delta: number
  is_available: boolean
  sort_order: number
}

export interface ProductOptionGroup {
  id: string
  restaurant_id: string
  product_id: string
  name: string
  selection_mode: OptionSelectionMode
  sort_order: number
  options?: ProductOption[]
}

export interface Product {
  id: string
  restaurant_id: string
  category_id: string
  name: string
  description: string | null
  price: number
  image_url: string | null
  is_available: boolean
  is_published: boolean
  sort_order: number
  unavailable_branch_ids?: string[]
  option_groups?: ProductOptionGroup[]
}

export type CardStyle = 'redondeada' | 'plana' | 'sombra' | 'suave' | 'elevada' | 'borde'
export type BgMode = 'plantilla' | 'color' | 'degradado' | 'textura'
export type BgGradient =
  | 'atardecer' | 'oceano' | 'menta' | 'rosa' | 'arena' | 'noche' | 'bosque' | 'vino' | 'uva'
  | 'bicolor_crema' | 'diagonal_brisa' | 'franja_noche' | 'aura_calida' | 'aura_neon'
export type BgTexture =
  | 'puntos' | 'lineas' | 'cuadricula' | 'papel'
  | 'aura_suave' | 'doble_aura' | 'corte_superior'

export interface Theme {
  restaurant_id?: string
  template: 'clasico' | 'moderno' | 'oscuro' | 'elegante'
  primary_color: string
  secondary_color: string
  button_color: string
  product_card_color?: string | null
  font: 'Inter' | 'Poppins' | 'Montserrat' | 'Playfair Display' | 'Lora'
  card_style: CardStyle
  layout: 'horizontal' | 'cuadricula' | 'compacta' | 'lista' | 'grande' | 'carrusel' | 'texto' | 'simple'
  bg_mode: BgMode
  bg_color: string
  bg_gradient: BgGradient
  bg_texture: BgTexture
  show_promotions_title?: boolean
}

export interface Promotion {
  id: string
  restaurant_id: string
  title: string
  description: string | null
  /** Precio opcional: con precio la promoción se puede pedir; sin precio es solo informativa */
  price?: number | null
  image_url: string | null
  starts_at: string | null
  ends_at: string | null
  is_active: boolean
}

export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  is_superadmin: boolean
  otp_verified?: boolean
}

export interface Membership {
  restaurant_id: string
  role: 'owner' | 'editor'
  restaurant: { id: string; name: string; slug: string }
}

export interface PublicMenuData {
  restaurant: PublicRestaurant
  theme: Theme
  branches: Branch[]
  categories: Category[]
  products: Product[]
  promotions: Promotion[]
  max_branches?: number
}

export type PublicMenuResponse =
  | ({ available: true; status: SubStatus } & PublicMenuData)
  | { available: false; status: SubStatus; restaurant: { name: string; logo_url: string | null } }