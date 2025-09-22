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
  bio?: string
  specialization?: string
  yearsExperience?: number
  rating: number
  totalReviews: number
  instagramUrl?: string
  portfolioUrls: string[]
  isActive: boolean
  isVisible: boolean
  commissionRate: number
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
