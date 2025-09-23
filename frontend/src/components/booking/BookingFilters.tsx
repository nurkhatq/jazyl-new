// frontend/src/components/booking/BookingFilters.tsx
'use client'

import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Master, Service, BookingFilters as IBookingFilters } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Select } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CalendarIcon, UserIcon, ScissorsIcon, DollarSignIcon, ClockIcon } from 'lucide-react'
import { format } from 'date-fns'

interface Props {
  filters: IBookingFilters
  masters: Master[]
  services: Service[]
  onChange: (filters: IBookingFilters) => void
}

export default function BookingFilters({ filters, masters, services, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const [localFilters, setLocalFilters] = useState<IBookingFilters>(filters)
  const [isExpanded, setIsExpanded] = useState(false)

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      setLocalFilters({ ...localFilters, date: format(date, 'yyyy-MM-dd') })
    }
  }

  const handleMasterSelect = (masterId: string) => {
    const currentMasters = localFilters.masterIds || []
    const newMasters = currentMasters.includes(masterId)
      ? currentMasters.filter(id => id !== masterId)
      : [...currentMasters, masterId]
    
    setLocalFilters({ ...localFilters, masterIds: newMasters })
  }

  const handleServiceSelect = (serviceId: string) => {
    const currentServices = localFilters.serviceIds || []
    const newServices = currentServices.includes(serviceId)
      ? currentServices.filter(id => id !== serviceId)
      : [...currentServices, serviceId]
    
    setLocalFilters({ ...localFilters, serviceIds: newServices })
  }

  const handlePriceRangeChange = (value: number[]) => {
    setLocalFilters({
      ...localFilters,
      priceRange: { min: value[0], max: value[1] }
    })
  }

  const handleApplyFilters = () => {
    onChange(localFilters)
  }

  const handleResetFilters = () => {
    setLocalFilters({})
    onChange({})
  }

  const getActiveFilterCount = () => {
    let count = 0
    if (localFilters.date) count++
    if (localFilters.masterIds?.length) count += localFilters.masterIds.length
    if (localFilters.serviceIds?.length) count += localFilters.serviceIds.length
    if (localFilters.priceRange) count++
    return count
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{t('booking.filters.title')}</CardTitle>
          {getActiveFilterCount() > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {getActiveFilterCount()} {t('common.filters_active')}
              </span>
              <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                {t('common.reset')}
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Quick filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Date picker */}
          <div>
            <label className="text-sm font-medium mb-2 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4" />
              {t('booking.filters.date')}
            </label>
            <Calendar
              mode="single"
              selected={localFilters.date ? new Date(localFilters.date) : undefined}
              onSelect={handleDateSelect}
              disabled={(date) => date < new Date()}
              className="rounded-md border"
            />
          </div>

          {/* Master selection */}
          <div>
            <label className="text-sm font-medium mb-2 flex items-center gap-2">
              <UserIcon className="h-4 w-4" />
              {t('booking.filters.master')}
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {masters.map(master => (
                <label key={master.id} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localFilters.masterIds?.includes(master.id) || false}
                    onChange={() => handleMasterSelect(master.id)}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm">{master.displayName}</span>
                  {master.rating > 0 && (
                    <span className="text-xs text-gray-500">⭐ {master.rating}</span>
                  )}
                </label>
              ))}
            </div>
          </div>

          {/* Service selection */}
          <div>
            <label className="text-sm font-medium mb-2 flex items-center gap-2">
              <ScissorsIcon className="h-4 w-4" />
              {t('booking.filters.service')}
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {services.map(service => (
                <label key={service.id} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localFilters.serviceIds?.includes(service.id) || false}
                    onChange={() => handleServiceSelect(service.id)}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm">{service.name[i18n.language]}</span>
                  <span className="text-xs text-gray-500">
                    {service.basePrice} {t('common.currency')}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Price range */}
          <div>
            <label className="text-sm font-medium mb-2 flex items-center gap-2">
              <DollarSignIcon className="h-4 w-4" />
              {t('booking.filters.price')}
            </label>
            <div className="px-2">
              <Slider
                min={0}
                max={50000}
                step={1000}
                value={[
                  localFilters.priceRange?.min || 0,
                  localFilters.priceRange?.max || 50000
                ]}
                onValueChange={handlePriceRangeChange}
                className="mb-2"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>{localFilters.priceRange?.min || 0} {t('common.currency')}</span>
                <span>{localFilters.priceRange?.max || 50000} {t('common.currency')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Advanced filters toggle */}
        <Button
          variant="link"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-0"
        >
          {isExpanded ? t('booking.filters.less') : t('booking.filters.more')}
        </Button>

        {/* Advanced filters */}
        {isExpanded && (
          <div className="pt-4 border-t space-y-4">
            {/* Time slots */}
            <div>
              <label className="text-sm font-medium mb-2 flex items-center gap-2">
                <ClockIcon className="h-4 w-4" />
                {t('booking.filters.time_preference')}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['09:00', '12:00', '15:00', '18:00'].map(time => (
                  <Button
                    key={time}
                    variant={localFilters.timeSlots?.includes(time) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      const current = localFilters.timeSlots || []
                      setLocalFilters({
                        ...localFilters,
                        timeSlots: current.includes(time)
                          ? current.filter(t => t !== time)
                          : [...current, time]
                      })
                    }}
                  >
                    {time}
                  </Button>
                ))}
              </div>
            </div>

            {/* Duration filter */}
            <div>
              <label className="text-sm font-medium mb-2">
                {t('booking.filters.duration')}
              </label>
              <Slider
                min={30}
                max={240}
                step={30}
                value={[
                  localFilters.duration?.min || 30,
                  localFilters.duration?.max || 240
                ]}
                onValueChange={(value) => {
                  setLocalFilters({
                    ...localFilters,
                    duration: { min: value[0], max: value[1] }
                  })
                }}
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>{localFilters.duration?.min || 30} {t('common.minutes')}</span>
                <span>{localFilters.duration?.max || 240} {t('common.minutes')}</span>
              </div>
            </div>
          </div>
        )}

        {/* Apply button */}
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={handleResetFilters}>
            {t('common.reset')}
          </Button>
          <Button onClick={handleApplyFilters}>
            {t('booking.filters.apply')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}