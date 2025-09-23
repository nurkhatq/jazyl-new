import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getTenantFromDomain } from '@/lib/utils/tenant'
import OwnerDashboard from '@/components/pages/OwnerDashboard'

export default async function DashboardPage() {
  const headersList = headers()
  const host = headersList.get('host') || ''
  
  const tenant = await getTenantFromDomain(host)
  
  if (!tenant) {
    redirect('/auth/login')
  }
  
  return <OwnerDashboard />
}
