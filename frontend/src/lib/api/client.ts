import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import { getSession, refreshToken } from '@/lib/auth'
import { 
  Master, 
  Service, 
  Booking, 
  Tenant, 
  TenantTheme,
  AvailabilitySlot,
  BookingFilters as IBookingFilters,
  AuthResponse,
  LoginData,
  RegisterData,
  MasterFilters,
  MasterService,
  AvailabilityParams,
  AvailabilityResponse,
  ServiceAssignment,
  PermissionUpdate,
  PermissionRequest,
  PermissionRequestResponse,
  ServiceFilters,
  BookingAvailability,
  BookingSearchParams,
  BookingSearchResult,
  CreateBookingData,
  BookingListParams,
  UpdateBookingData,
  RescheduleData,
  AnalyticsParams,
  AnalyticsOverview,
  BookingAnalytics,
  RevenueAnalytics,
  CreateServiceData,
  UpdateServiceData,
  DiscountFilters,
  Discount,
  CreateDiscountData,
  UpdateDiscountData,
  PermissionRequestFilters,
  ClientFilters,
  Client
} from '@/lib/types'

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

  async updateMaster(id: string, data: Partial<Master>): Promise<Master> {
    const response = await this.client.put(`/masters/${id}`, data)
    return response.data
  }

  async deleteMaster(id: string): Promise<void> {
    await this.client.delete(`/masters/${id}`)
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
  async getBookingAvailability(params: IBookingFilters): Promise<BookingAvailability[]> {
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

  // Service Management endpoints
  async createService(data: CreateServiceData): Promise<Service> {
    const response = await this.client.post('/services', data)
    return response.data
  }

  async updateService(id: string, data: UpdateServiceData): Promise<Service> {
    const response = await this.client.put(`/services/${id}`, data)
    return response.data
  }

  async deleteService(id: string): Promise<void> {
    await this.client.delete(`/services/${id}`)
  }

  // Booking Management endpoints
  async updateBookingStatus(id: string, status: string): Promise<void> {
    await this.client.patch(`/bookings/${id}/status`, { status })
  }

  // Discount Management endpoints
  async getDiscounts(params?: DiscountFilters): Promise<Discount[]> {
    const response = await this.client.get('/discounts', { params })
    return response.data
  }

  async createDiscount(data: CreateDiscountData): Promise<Discount> {
    const response = await this.client.post('/discounts', data)
    return response.data
  }

  async updateDiscount(id: string, data: UpdateDiscountData): Promise<Discount> {
    const response = await this.client.put(`/discounts/${id}`, data)
    return response.data
  }

  async deleteDiscount(id: string): Promise<void> {
    await this.client.delete(`/discounts/${id}`)
  }

  // Permission Management endpoints
  async getPermissionRequests(params?: PermissionRequestFilters): Promise<PermissionRequest[]> {
    const response = await this.client.get('/permission-requests', { params })
    return response.data
  }

  async approvePermissionRequest(id: string, notes?: string): Promise<void> {
    await this.client.patch(`/permission-requests/${id}/approve`, { notes })
  }

  async rejectPermissionRequest(id: string, notes?: string): Promise<void> {
    await this.client.patch(`/permission-requests/${id}/reject`, { notes })
  }

  // Client Management endpoints
  async getClients(params?: ClientFilters): Promise<Client[]> {
    const response = await this.client.get('/clients', { params })
    return response.data
  }

  async getClient(id: string): Promise<Client> {
    const response = await this.client.get(`/clients/${id}`)
    return response.data
  }

  // Theme Management endpoints
  async getTheme(): Promise<TenantTheme> {
    const response = await this.client.get('/themes')
    return response.data
  }

  async saveTheme(theme: TenantTheme): Promise<TenantTheme> {
    const response = await this.client.put('/themes', theme)
    return response.data
  }
}

export const apiClient = new ApiClient()