import { PageHeader } from '@/components/ui/Feedback'
import RestaurantInfoForm from '@/features/restaurants/RestaurantInfoForm'
import BranchesManager from './BranchesManager'
import DeliveryPinCard from './DeliveryPinCard'
import { useRestaurant } from './RestaurantContext'
import { SectionGuide } from './SectionGuide'

export default function InfoPage() {
  const { restaurant, canWrite, reload } = useRestaurant()
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Mi restaurante" subtitle="Datos que se muestran en tu menú público." />
      <SectionGuide section="info" restaurantId={restaurant.id} />
      <RestaurantInfoForm key={restaurant.id + restaurant.name} restaurant={restaurant} disabled={!canWrite} onSaved={reload} />
      <BranchesManager />
      <DeliveryPinCard restaurantId={restaurant.id} canWrite={canWrite} />
    </div>
  )
}