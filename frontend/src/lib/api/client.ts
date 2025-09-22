import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import { getSession, refreshToken } from '@/lib/auth'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'

class ApiClient {
  private client: AxiosInstance
  
  constructor() {
    this.client = axios.create({
      baseURL: `${API_BASE_URL}/api/v1`,
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    // Request interceptor for auth
    this.client.interceptors.request.use(
      async (config) => {
        const session = await getSession()
        if (session?.accessToken) {
          config.headers.Authorization = `Bearer ${session.accessToken}`
        }
        
        // Add tenant ID if available
        const tenantId = localStorage.getItem('tenantId')
        if (tenantId) {
          config.headers['X-Tenant-ID'] = tenantId
        }
        
        // Add language header
        const locale = localStorage.getItem('locale') || 'kk'
        config.headers['Accept-Language'] = locale
        
        return config
      },
      (error) => Promise.reject(error)
    )
    
    // Response interceptor for token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config
        
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true
          
          try {
            await refreshToken()
            return this.client(originalRequest)
          } catch (refreshError) {
            // Redirect to login
            window.location.href = '/auth/login'
            return Promise.reject(refreshError)
          }
        }
        
        return Promise.reject(error)
      }
    )
  }
  
  // Auth endpoints
  async register(data: RegisterData): Promise<AuthResponse> {
    const response = await this.client.post('/auth/register', data)
    return response.data
  }
  
  async login(data: LoginData): Promise<AuthResponse> {
    const response = await this.client.post('/auth/login', data)
    return response.data
  }
  
  async logout(): Promise<void> {
    await this.client.post('/auth/logout')
  }
  
  // Master endpoints
  async getMasters(params?: MasterFilters): Promise<Master[]> {
    const response = await this.client.get('/masters', { params })
    return response.data
  }
  
  async getMaster(id: string): Promise<Master> {
    const response = await this.client.get(`/masters/${id}`)
    return response.data
  }
  
  async getMasterServices(id: string): Promise<MasterService[]> {
    const response = await this.client.get(`/masters/${id}/services`)
    return response.data
  }
  
  async getMasterAvailability(id: string, params: AvailabilityParams): Promise<AvailabilityResponse> {
    const response = await this.client.post(`/masters/${id}/availability`, params)
    return response.data
  }
  
  async assignServicesToMaster(masterId: string, services: ServiceAssignment[]): Promise<MasterService[]> {
    const response = await this.client.post(`/masters/${masterId}/services`, services)
    return response.data
  }
  
  async updateMasterPermissions(masterId: string, permissions: PermissionUpdate): Promise<void> {
    await this.client.put(`/masters/${masterId}/permissions`, permissions)
  }
  
  async requestPermission(masterId: string, request: PermissionRequest): Promise<PermissionRequestResponse> {
    const response = await this.client.post(`/masters/${masterId}/permission-requests`, request)
    return response.data
  }
  
  // Service endpoints
  async getServices(params?: ServiceFilters): Promise<Service[]> {
    const response = await this.client.get('/services', { params })
    return response.data
  }
  
  async getService(id: string): Promise<Service> {
    const response = await this.client.get(`/services/${id}`)
    return response.data
  }
  
  async getServiceMasters(id: string): Promise<Master[]> {
    const response = await this.client.get(`/services/${id}/masters`)
    return response.data
  }
  
  // Booking endpoints
  async getBookingAvailability(params: BookingFilters): Promise<BookingAvailability[]> {
    const response = await this.client.get('/bookings/availability', { params })
    return response.data
  }
  
  async searchBookings(params: BookingSearchParams): Promise<BookingSearchResult> {
    const response = await this.client.get('/bookings/search', { params })
    return response.data
  }
  
  async createBooking(data: CreateBookingData): Promise<Booking> {
    const response = await this.client.post('/bookings', data)
    return response.data
  }
  
  async getBookings(params?: BookingListParams): Promise<Booking[]> {
    const response = await this.client.get('/bookings', { params })
    return response.data
  }
  
  async getBooking(id: string): Promise<Booking> {
    const response = await this.client.get(`/bookings/${id}`)
    return response.data
  }
  
  async updateBooking(id: string, data: UpdateBookingData): Promise<Booking> {
    const response = await this.client.put(`/bookings/${id}`, data)
    return response.data
  }
  
  async cancelBooking(id: string, reason?: string): Promise<void> {
    await this.client.delete(`/bookings/${id}`, { data: { reason } })
  }
  
  async confirmBooking(id: string): Promise<void> {
    await this.client.post(`/bookings/${id}/confirm`)
  }
  
  async rescheduleBooking(id: string, data: RescheduleData): Promise<Booking> {
    const response = await this.client.post(`/bookings/${id}/reschedule`, data)
    return response.data
  }
  
  // Tenant endpoints
  async getTenant(subdomain: string): Promise<Tenant> {
    const response = await this.client.get(`/tenants/${subdomain}`)
    return response.data
  }
  
  async getTenantTheme(subdomain: string): Promise<TenantTheme> {
    const response = await this.client.get(`/tenants/${subdomain}/theme`)
    return response.data
  }
  
  async updateTenantTheme(theme: Partial<TenantTheme>): Promise<TenantTheme> {
    const response = await this.client.put('/themes', theme)
    return response.data
  }
  
  // Analytics endpoints
  async getAnalyticsOverview(params?: AnalyticsParams): Promise<AnalyticsOverview> {
    const response = await this.client.get('/analytics/overview', { params })
    return response.data
  }
  
  async getBookingAnalytics(params?: AnalyticsParams): Promise<BookingAnalytics> {
    const response = await this.client.get('/analytics/bookings', { params })
    return response.data
  }
  
  async getRevenueAnalytics(params?: AnalyticsParams): Promise<RevenueAnalytics> {
    const response = await this.client.get('/analytics/revenue', { params })
    return response.data
  }
}

export const apiClient = new ApiClient()