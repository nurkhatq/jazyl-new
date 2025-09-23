// Utility functions for tenant management

export async function getTenantFromDomain(host: string): Promise<any> {
  // Mock tenant data - in a real app, this would fetch from your API
  const mockTenants = [
    {
      id: 'tenant-1',
      subdomain: 'salon-beauty',
      name: 'Beauty Salon',
      description: 'Premium beauty salon in Almaty',
      logoUrl: '/logos/salon-beauty.png',
      timezone: 'Asia/Almaty',
      defaultLanguage: 'kk',
      isActive: true
    },
    {
      id: 'tenant-2', 
      subdomain: 'barbershop-men',
      name: 'Men\'s Barbershop',
      description: 'Traditional barbershop for men',
      logoUrl: '/logos/barbershop-men.png',
      timezone: 'Asia/Almaty',
      defaultLanguage: 'ru',
      isActive: true
    },
    {
      id: 'tenant-3',
      subdomain: 'clinic-dental',
      name: 'Dental Clinic',
      description: 'Modern dental clinic',
      logoUrl: '/logos/clinic-dental.png', 
      timezone: 'Asia/Almaty',
      defaultLanguage: 'en',
      isActive: true
    }
  ]

  // Extract subdomain from host
  const subdomain = host.split('.')[0]
  
  // Find matching tenant
  const tenant = mockTenants.find(t => t.subdomain === subdomain)
  
  return tenant || null
}

export function getTenantTheme(tenantId: string): any {
  // Mock theme data - in a real app, this would fetch from your API
  return {
    primaryColor: '#3b82f6',
    secondaryColor: '#64748b', 
    accentColor: '#f59e0b',
    backgroundColor: '#ffffff',
    textColor: '#1f2937',
    fontFamily: 'Inter',
    borderRadius: '8px',
    customCss: '',
    layoutTemplate: 'modern',
    headerLayout: 'centered',
    bookingLayout: 'grid',
    showMasterRatings: true,
    showServiceDuration: true,
    showPriceRange: true
  }
}

export function validateTenantAccess(userId: string, tenantId: string): boolean {
  // Mock validation - in a real app, this would check user permissions
  return true
}
