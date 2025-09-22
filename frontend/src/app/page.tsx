// frontend/src/app/page.tsx
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getTenantFromDomain } from '@/lib/utils/tenant'
import PublicBookingPage from '@/components/pages/PublicBookingPage'
import PlatformLandingPage from '@/components/pages/PlatformLandingPage'

export default async function HomePage() {
  const headersList = headers()
  const host = headersList.get('host') || ''
  
  const tenant = await getTenantFromDomain(host)
  
  if (host.startsWith('platform.')) {
    return <PlatformLandingPage />
  }
  
  if (host.startsWith('owner.') && tenant) {
    redirect('/dashboard')
  }
  
  if (host.startsWith('master.') && tenant) {
    redirect('/master/dashboard')
  }
  
  if (tenant) {
    return <PublicBookingPage tenant={tenant} />
  }
  
  return <PlatformLandingPage />
}