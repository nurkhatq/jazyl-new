import React, { useState } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Master, Service, AvailabilitySlot } from '@/lib/types'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency, formatDate, formatTime } from '@/lib/utils'
import { CalendarIcon, ClockIcon, UserIcon, DollarSignIcon } from 'lucide-react'

interface Props {
  isOpen: boolean
  onClose: () => void
  onConfirm: (bookingData: BookingData) => void
  master?: Master
  service?: Service
  slot?: AvailabilitySlot
}

interface BookingData {
  clientName: string
  clientPhone: string
  clientEmail: string
  notes?: string
}

export default function BookingModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  master, 
  service, 
  slot 
}: Props) {
  const { t } = useTranslation()
  const [formData, setFormData] = useState<BookingData>({
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    notes: ''
  })
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    
    try {
      await onConfirm(formData)
      onClose()
      setFormData({
        clientName: '',
        clientPhone: '',
        clientEmail: '',
        notes: ''
      })
    } catch (error) {
      console.error('Booking error:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (field: keyof BookingData) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData(prev => ({
      ...prev,
      [field]: e.target.value
    }))
  }

  if (!master || !service || !slot) {
    return null
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('booking.confirm_booking')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Booking Summary */}
          <Card>
            <CardContent className="pt-4">
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <UserIcon className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{master.displayName}</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                  <span>{formatDate(slot.date)}</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <ClockIcon className="w-4 h-4 text-muted-foreground" />
                  <span>{formatTime(slot.startTime)} - {formatTime(slot.endTime)}</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <DollarSignIcon className="w-4 h-4 text-muted-foreground" />
                  <span className="font-semibold">{formatCurrency(service.basePrice)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Booking Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                {t('booking.client_name')} *
              </label>
              <Input
                value={formData.clientName}
                onChange={handleInputChange('clientName')}
                placeholder={t('booking.enter_name')}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {t('booking.client_phone')} *
              </label>
              <Input
                type="tel"
                value={formData.clientPhone}
                onChange={handleInputChange('clientPhone')}
                placeholder={t('booking.enter_phone')}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {t('booking.client_email')}
              </label>
              <Input
                type="email"
                value={formData.clientEmail}
                onChange={handleInputChange('clientEmail')}
                placeholder={t('booking.enter_email')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                {t('booking.notes')}
              </label>
              <textarea
                value={formData.notes}
                onChange={handleInputChange('notes')}
                placeholder={t('booking.enter_notes')}
                className="w-full px-3 py-2 border border-input bg-background rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                rows={3}
              />
            </div>

            <div className="flex space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1"
                disabled={isLoading}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={isLoading || !formData.clientName || !formData.clientPhone}
              >
                {isLoading ? t('booking.creating') : t('booking.confirm')}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
