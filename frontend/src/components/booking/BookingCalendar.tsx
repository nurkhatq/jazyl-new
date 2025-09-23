import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { AvailabilitySlot } from '@/lib/types'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { format, isSameDay, addDays } from 'date-fns'

interface Props {
  availabilitySlots: AvailabilitySlot[]
  onSlotSelect: (slot: AvailabilitySlot) => void
  selectedDate?: Date
  onDateSelect: (date: Date) => void
}

export default function BookingCalendar({ 
  availabilitySlots, 
  onSlotSelect, 
  selectedDate,
  onDateSelect 
}: Props) {
  const { t } = useTranslation()
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)

  // Group slots by date
  const slotsByDate = availabilitySlots.reduce((acc, slot) => {
    const date = new Date(slot.date)
    const dateKey = format(date, 'yyyy-MM-dd')
    
    if (!acc[dateKey]) {
      acc[dateKey] = []
    }
    acc[dateKey].push(slot)
    
    return acc
  }, {} as Record<string, AvailabilitySlot[]>)

  const handleSlotClick = (slot: AvailabilitySlot) => {
    setSelectedSlot(slot)
    onSlotSelect(slot)
  }

  const getAvailableSlotsForDate = (date: Date) => {
    const dateKey = format(date, 'yyyy-MM-dd')
    return slotsByDate[dateKey] || []
  }

  const isDateAvailable = (date: Date) => {
    const slots = getAvailableSlotsForDate(date)
    return slots.some(slot => slot.isAvailable)
  }

  const getDateClass = (date: Date) => {
    const baseClass = 'relative'
    
    if (isDateAvailable(date)) {
      return `${baseClass} bg-green-50 text-green-700`
    }
    
    return baseClass
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('booking.select_date')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Calendar
            value={selectedDate}
            onChange={onDateSelect}
            className="w-full"
          />
        </CardContent>
      </Card>

      {selectedDate && (
        <Card>
          <CardHeader>
            <CardTitle>
              {t('booking.available_times')} - {format(selectedDate, 'PPP')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {getAvailableSlotsForDate(selectedDate).length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  {t('booking.no_slots_available')}
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {getAvailableSlotsForDate(selectedDate)
                    .filter(slot => slot.isAvailable)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map((slot, index) => (
                      <Button
                        key={index}
                        variant={selectedSlot?.startTime === slot.startTime ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleSlotClick(slot)}
                        className="h-10"
                      >
                        {slot.startTime}
                      </Button>
                    ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
