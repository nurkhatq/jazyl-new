// frontend/src/components/pages/PublicBookingPage.tsx
'use client'

import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Master, Service, BookingFilters as IBookingFilters, AvailabilitySlot, Tenant } from '@/lib/types'
import BookingFilters from '@/components/booking/BookingFilters'
import MasterCard from '@/components/booking/MasterCard'
import ServiceCard from '@/components/booking/ServiceCard'
import BookingCalendar from '@/components/booking/BookingCalendar'
import BookingModal from '@/components/booking/BookingModal'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import LanguageSelector from '@/components/ui/language-selector'

interface Props {
  tenant: Tenant
}

export default function PublicBookingPage({ tenant }: Props) {
  const { t, i18n } = useTranslation()
  const [masters, setMasters] = useState<Master[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [filters, setFilters] = useState<IBookingFilters>({})
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([])
  const [selectedMaster, setSelectedMaster] = useState<Master | null>(null)
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'masters' | 'services' | 'calendar'>('services')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadInitialData()
  }, [])

  useEffect(() => {
    if (filters) {
      searchAvailability()
    }
  }, [filters])

  const loadInitialData = async () => {
    setLoading(true)
    try {
      const [mastersData, servicesData] = await Promise.all([
        apiClient.getMasters({ tenantId: tenant.id, isActive: true, isVisible: true }),
        apiClient.getServices({ tenantId: tenant.id, isActive: true })
      ])
      setMasters(mastersData)
      setServices(servicesData)
    } catch (error) {
      console.error('Failed to load data:', error)
    } finally {
      setLoading(false)
    }
  }

  const searchAvailability = async () => {
    if (!filters.date && !filters.dateRange) return

    setLoading(true)
    try {
      const data = await apiClient.getBookingAvailability(filters)
      setAvailability(data)
    } catch (error) {
      console.error('Failed to search availability:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFilterChange = (newFilters: IBookingFilters) => {
    setFilters(newFilters)
  }

  const handleSelectMaster = async (master: Master) => {
    setSelectedMaster(master)
    if (selectedService) {
      // Load availability for master + service
      const availability = await apiClient.getMasterAvailability(master.id, {
        serviceId: selectedService.id,
        date: filters.date || new Date().toISOString().split('T')[0],
        dateRange: { 
          start: filters.date || new Date().toISOString().split('T')[0],
          end: filters.date || new Date().toISOString().split('T')[0]
        }
      })
      setAvailability(availability.availableSlots)
    }
  }

  const handleSelectService = async (service: Service) => {
    setSelectedService(service)
    if (selectedMaster) {
      // Load availability for master + service
      const availability = await apiClient.getMasterAvailability(selectedMaster.id, {
        serviceId: service.id,
        date: filters.date || new Date().toISOString().split('T')[0],
        dateRange: { 
          start: filters.date || new Date().toISOString().split('T')[0],
          end: filters.date || new Date().toISOString().split('T')[0]
        }
      })
      setAvailability(availability.availableSlots)
    } else {
      // Show all masters providing this service
      const serviceMasters = await apiClient.getServiceMasters(service.id)
      setMasters(serviceMasters)
    }
  }

  const handleSelectSlot = (slot: AvailabilitySlot) => {
    setSelectedSlot(slot)
    if (selectedMaster && selectedService) {
      setIsBookingModalOpen(true)
    }
  }

  const handleBookingComplete = () => {
    setIsBookingModalOpen(false)
    setSelectedMaster(null)
    setSelectedService(null)
    setSelectedSlot(null)
    // Show success message
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {tenant.logoUrl && (
                <img src={tenant.logoUrl} alt={tenant.name} className="h-10 w-auto" />
              )}
              <h1 className="text-2xl font-bold text-gray-900">{tenant.name}</h1>
            </div>
            <div className="flex items-center space-x-4">
              <LanguageSelector />
              <Button variant="outline">{t('booking.myBookings')}</Button>
            </div>
          </div>
        </div>
      </header>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <BookingFilters
          filters={filters}
          masters={masters}
          services={services}
          onChange={handleFilterChange}
        />
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)}>
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="services">{t('booking.services')}</TabsTrigger>
            <TabsTrigger value="masters">{t('booking.masters')}</TabsTrigger>
            <TabsTrigger value="calendar">{t('booking.calendar')}</TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  isSelected={selectedService?.id === service.id}
                  onSelect={() => handleSelectService(service)}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="masters" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {masters.map((master) => (
                <MasterCard
                  key={master.id}
                  master={master}
                  isSelected={selectedMaster?.id === master.id}
                  onSelect={() => handleSelectMaster(master)}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="calendar">
            <BookingCalendar
              availabilitySlots={availability}
              selectedDate={selectedSlot ? new Date(selectedSlot.date) : undefined}
              onDateSelect={(date) => {
                // Handle date selection
                console.log('Date selected:', date)
              }}
              onSlotSelect={handleSelectSlot}
            />
          </TabsContent>
        </Tabs>

        {/* Selected Items Summary */}
        {(selectedMaster || selectedService) && (
          <div className="mt-8 p-4 bg-blue-50 rounded-lg">
            <h3 className="font-semibold mb-2">{t('booking.selected')}:</h3>
            <div className="flex flex-wrap gap-4">
              {selectedService && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">{t('booking.service')}:</span>
                  <span className="font-medium">{selectedService.name[i18n.language as keyof typeof selectedService.name] || selectedService.name.en}</span>
                </div>
              )}
              {selectedMaster && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">{t('booking.master')}:</span>
                  <span className="font-medium">{selectedMaster.displayName}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Booking Modal */}
      {isBookingModalOpen && selectedMaster && selectedService && selectedSlot && (
        <BookingModal
          isOpen={isBookingModalOpen}
          onClose={() => setIsBookingModalOpen(false)}
          onConfirm={handleBookingComplete}
          master={selectedMaster}
          service={selectedService}
          slot={selectedSlot}
        />
      )}
    </div>
  )
}