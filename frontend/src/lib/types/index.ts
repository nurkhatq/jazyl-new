// frontend/src/lib/types/index.ts
export interface Tenant {
  id: string
  subdomain: string
  name: string
  description?: string
  logoUrl?: string
  timezone: string
  defaultLanguage: string
  isActive: boolean
}

export interface User {
  id: string
  email: string
  phone?: string
  role: UserRole
  firstName?: string
  lastName?: string
  avatarUrl?: string
  language: string
  tenantId?: string
}

export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  OWNER = 'owner',
  MASTER = 'master',
  CLIENT = 'client'
}

export interface Master {
  id: string
  userId: string
  tenantId: string
  displayName: string
  email?: string
  bio?: string
  specialization?: string
  yearsExperience?: number
  rating: number
  totalReviews: number
  instagramUrl?: string
  portfolioUrls: string[]
  avatarUrl?: string
  isActive: boolean
  isVisible: boolean
  commissionRate: number
  services?: MasterService[]
}

export interface Service {
  id: string
  tenantId: string
  categoryId?: string
  name: LocalizedString
  description?: LocalizedString
  basePrice: number
  baseDuration: number
  bufferTime: number
  isActive: boolean
}

export interface LocalizedString {
  kk: string
  ru: string
  en: string
}

export interface MasterService {
  id: string
  masterId: string
  serviceId: string
  serviceName: LocalizedString
  isActive: boolean
  customPrice?: number
  customDuration?: number
  experienceLevel?: string
  portfolioImages: string[]
}

export interface Booking {
  id: string
  tenantId: string
  clientId?: string
  masterId: string
  serviceId: string
  bookingDate: string
  startTime: string
  endTime: string
  duration: number
  status: BookingStatus
  price: number
  discountAmount: number
  finalPrice: number
  notes?: string
  clientNotes?: string
  masterNotes?: string
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show'
}

export interface BookingFilters {
  date?: string
  dateRange?: { start: string; end: string }
  masterId?: string
  masterIds?: string[]
  serviceId?: string
  serviceIds?: string[]
  categoryId?: string
  timeSlots?: string[]
  duration?: { min: number; max: number }
  priceRange?: { min: number; max: number }
  availableOnly?: boolean
}

export interface AvailabilitySlot {
  date: string
  startTime: string
  endTime: string
  isAvailable: boolean
}

export interface MasterPermission {
  permission: string
  grantedAt: string
  grantedBy?: string
  expiresAt?: string
  isActive: boolean
}

export interface PermissionRequest {
  id: string
  masterId: string
  permission: string
  requestReason?: string
  status: 'pending' | 'approved' | 'rejected'
  requestedAt: string
  reviewedAt?: string
  reviewedBy?: string
  reviewNotes?: string
}

export interface TenantTheme {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  backgroundColor: string
  textColor: string
  fontFamily: string
  borderRadius: string
  customCss?: string
  layoutTemplate: string
  headerLayout: string
  bookingLayout: string
  showMasterRatings: boolean
  showServiceDuration: boolean
  showPriceRange: boolean
}

// Additional types for API responses and forms
export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: User
}

export interface LoginData {
  email: string
  password: string
}

export interface RegisterData {
  email: string
  password: string
  firstName?: string
  lastName?: string
  role: UserRole
  phone?: string
}

export interface MasterFilters {
  tenantId?: string
  isActive?: boolean
  isVisible?: boolean
  specialization?: string
}

export interface ServiceFilters {
  tenantId?: string
  isActive?: boolean
  categoryId?: string
}

export interface BookingSearchParams {
  tenantId?: string
  status?: BookingStatus
  masterId?: string
  serviceId?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  pageSize?: number
}

export interface BookingSearchResult {
  bookings: Booking[]
  pagination: {
    total: number
    page: number
    pageSize: number
    totalPages: number
  }
}

export interface BookingListParams {
  tenantId?: string
  status?: BookingStatus
  masterId?: string
  clientId?: string
  dateFrom?: string
  dateTo?: string
}

export interface CreateBookingData {
  masterId: string
  serviceId: string
  bookingDate: string
  startTime: string
  duration: number
  clientName: string
  clientPhone: string
  clientEmail?: string
  notes?: string
}

export interface UpdateBookingData {
  newDate?: string
  newTime?: string
  notes?: string
}

export interface RescheduleData {
  newDate: string
  newTime: string
  reason?: string
}

export interface ServiceAssignment {
  serviceId: string
  customPrice?: number
  customDuration?: number
  experienceLevel?: string
  portfolioImages?: string[]
}

export interface PermissionUpdate {
  permissions: string[]
  grantedBy: string
  notes?: string
}

export interface PermissionRequestResponse {
  id: string
  status: string
  message: string
}

export interface Discount {
  id: string
  name: string
  description?: string
  type: 'percentage' | 'fixed'
  value: number
  minOrderAmount?: number
  maxDiscountAmount?: number
  usageLimit?: number
  usedCount: number
  validFrom: string
  validUntil: string
  isActive: boolean
  applicableServices?: string[]
  applicableMasters?: string[]
}

export interface DiscountFilters {
  tenantId?: string
  isActive?: boolean
  validFrom?: string
  validUntil?: string
}

export interface CreateDiscountData {
  name: string
  description?: string
  type: 'percentage' | 'fixed'
  value: number
  minOrderAmount?: number
  maxDiscountAmount?: number
  usageLimit?: number
  validFrom: string
  validUntil: string
  isActive?: boolean
  applicableServices?: string[]
  applicableMasters?: string[]
}

export interface UpdateDiscountData {
  name?: string
  description?: string
  type?: 'percentage' | 'fixed'
  value?: number
  minOrderAmount?: number
  maxDiscountAmount?: number
  usageLimit?: number
  validFrom?: string
  validUntil?: string
  isActive?: boolean
  applicableServices?: string[]
  applicableMasters?: string[]
}

export interface PermissionRequestFilters {
  tenantId?: string
  status?: 'pending' | 'approved' | 'rejected'
  masterId?: string
}

export interface Client {
  id: string
  name: string
  email?: string
  phone?: string
  totalBookings: number
  totalSpent: number
  lastVisit?: string
  averageRating: number
  favoriteMaster?: string
  favoriteService?: string
  status: 'active' | 'inactive' | 'vip'
  joinDate: string
  notes?: string
}

export interface ClientFilters {
  tenantId?: string
  status?: 'active' | 'inactive' | 'vip'
  search?: string
  sortBy?: 'name' | 'totalSpent' | 'totalBookings' | 'lastVisit'
  sortOrder?: 'asc' | 'desc'
}

export interface CreateServiceData {
  categoryId?: string
  name: LocalizedString
  description?: LocalizedString
  basePrice: number
  baseDuration: number
  bufferTime?: number
  isActive?: boolean
}

export interface UpdateServiceData {
  categoryId?: string
  name?: LocalizedString
  description?: LocalizedString
  basePrice?: number
  baseDuration?: number
  bufferTime?: number
  isActive?: boolean
}

export interface AnalyticsParams {
  tenantId?: string
  period?: '7d' | '30d' | '90d' | '1y'
  dateFrom?: string
  dateTo?: string
}

export interface AnalyticsOverview {
  revenue: {
    total: number
    change: number
    trend: 'up' | 'down'
  }
  bookings: {
    total: number
    change: number
    trend: 'up' | 'down'
  }
  clients: {
    total: number
    new: number
    change: number
    trend: 'up' | 'down'
  }
  masters: {
    total: number
    active: number
    averageRating: number
  }
}

export interface BookingAnalytics {
  total: number
  byStatus: Record<BookingStatus, number>
  byDay: Record<string, number>
  trends: {
    daily: Array<{ date: string; count: number }>
    weekly: Array<{ week: string; count: number }>
    monthly: Array<{ month: string; count: number }>
  }
}

export interface RevenueAnalytics {
  total: number
  change: number
  trend: 'up' | 'down'
  byService: Array<{
    serviceId: string
    serviceName: string
    revenue: number
    percentage: number
  }>
  byMaster: Array<{
    masterId: string
    masterName: string
    revenue: number
    percentage: number
  }>
  trends: {
    daily: Array<{ date: string; revenue: number }>
    weekly: Array<{ week: string; revenue: number }>
    monthly: Array<{ month: string; revenue: number }>
  }
}

export interface AvailabilityParams {
  masterId?: string
  serviceId?: string
  date?: string
  dateRange?: { start: string; end: string }
}

export interface AvailabilityResponse {
  masterId: string
  masterName: string
  serviceId: string
  serviceName: string
  availableSlots: AvailabilitySlot[]
}

export interface BookingAvailability {
  masterId: string
  masterName: string
  serviceId: string
  serviceName: string
  date: string
  startTime: string
  endTime: string
  isAvailable: boolean
  price: number
}