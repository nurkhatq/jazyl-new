import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getTenantFromDomain } from '@/lib/utils/tenant'
import MasterDashboard from '@/components/pages/MasterDashboard'

export default async function MasterDashboardPage() {
  const headersList = headers()
  const host = headersList.get('host') || ''
  
  const tenant = await getTenantFromDomain(host)
  
  if (!tenant) {
    redirect('/auth/login')
  }
  
  return <MasterDashboard />
}
