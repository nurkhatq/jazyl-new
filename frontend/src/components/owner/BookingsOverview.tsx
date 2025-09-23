import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Booking, BookingStatus } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectItem } from '@/components/ui/select'
import { 
  CalendarIcon, 
  ClockIcon, 
  UserIcon, 
  CheckCircleIcon,
  XCircleIcon,
  EyeIcon
} from 'lucide-react'
import { formatCurrency, formatDate, formatTime } from '@/lib/utils'

export default function BookingsOverview() {
  const { t } = useTranslation()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)

  useEffect(() => {
    loadBookings()
  }, [statusFilter])

  const loadBookings = async () => {
    try {
      setIsLoading(true)
      const filters = statusFilter === 'all' ? {} : { status: statusFilter }
      const data = await apiClient.getBookings(filters)
      setBookings(data)
    } catch (error) {
      console.error('Error loading bookings:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleStatusChange = async (booking: Booking, newStatus: BookingStatus) => {
    try {
      await apiClient.updateBookingStatus(booking.id, newStatus)
      await loadBookings()
    } catch (error) {
      console.error('Error updating booking status:', error)
    }
  }

  const getStatusBadge = (status: BookingStatus) => {
    const statusConfig = {
      [BookingStatus.PENDING]: { variant: 'secondary' as const, label: t('booking.status.pending') },
      [BookingStatus.CONFIRMED]: { variant: 'default' as const, label: t('booking.status.confirmed') },
      [BookingStatus.COMPLETED]: { variant: 'default' as const, label: t('booking.status.completed') },
      [BookingStatus.CANCELLED]: { variant: 'destructive' as const, label: t('booking.status.cancelled') },
      [BookingStatus.NO_SHOW]: { variant: 'destructive' as const, label: t('booking.status.no_show') },
    }

    const config = statusConfig[status]
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  const getStatusActions = (booking: Booking) => {
    const actions = []

    if (booking.status === BookingStatus.PENDING) {
      actions.push(
        <Button
          key="confirm"
          size="sm"
          variant="outline"
          onClick={() => handleStatusChange(booking, BookingStatus.CONFIRMED)}
        >
          <CheckCircleIcon className="w-4 h-4 mr-1" />
          {t('booking.confirm')}
        </Button>
      )
    }

    if (booking.status === BookingStatus.CONFIRMED) {
      actions.push(
        <Button
          key="complete"
          size="sm"
          variant="outline"
          onClick={() => handleStatusChange(booking, BookingStatus.COMPLETED)}
        >
          <CheckCircleIcon className="w-4 h-4 mr-1" />
          {t('booking.complete')}
        </Button>
      )
    }

    if (booking.status !== BookingStatus.CANCELLED && booking.status !== BookingStatus.COMPLETED) {
      actions.push(
        <Button
          key="cancel"
          size="sm"
          variant="outline"
          onClick={() => handleStatusChange(booking, BookingStatus.CANCELLED)}
        >
          <XCircleIcon className="w-4 h-4 mr-1" />
          {t('booking.cancel')}
        </Button>
      )
    }

    actions.push(
      <Button
        key="view"
        size="sm"
        variant="outline"
        onClick={() => setSelectedBooking(booking)}
      >
        <EyeIcon className="w-4 h-4 mr-1" />
        {t('common.view')}
      </Button>
    )

    return actions
  }

  const getTodayStats = () => {
    const today = new Date().toISOString().split('T')[0]
    const todayBookings = bookings.filter(b => b.bookingDate.startsWith(today))
    
    return {
      total: todayBookings.length,
      pending: todayBookings.filter(b => b.status === BookingStatus.PENDING).length,
      confirmed: todayBookings.filter(b => b.status === BookingStatus.CONFIRMED).length,
      completed: todayBookings.filter(b => b.status === BookingStatus.COMPLETED).length,
      revenue: todayBookings
        .filter(b => b.status === BookingStatus.COMPLETED)
        .reduce((sum, b) => sum + b.finalPrice, 0)
    }
  }

  const stats = getTodayStats()

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.bookings.title')}</h2>
        <div className="flex items-center space-x-2">
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
            <SelectItem value="all">{t('booking.all_statuses')}</SelectItem>
            <SelectItem value={BookingStatus.PENDING}>{t('booking.status.pending')}</SelectItem>
            <SelectItem value={BookingStatus.CONFIRMED}>{t('booking.status.confirmed')}</SelectItem>
            <SelectItem value={BookingStatus.COMPLETED}>{t('booking.status.completed')}</SelectItem>
            <SelectItem value={BookingStatus.CANCELLED}>{t('booking.status.cancelled')}</SelectItem>
            <SelectItem value={BookingStatus.NO_SHOW}>{t('booking.status.no_show')}</SelectItem>
          </Select>
        </div>
      </div>

      {/* Today's Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-sm text-muted-foreground">{t('booking.today_total')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            <div className="text-sm text-muted-foreground">{t('booking.pending')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">{stats.confirmed}</div>
            <div className="text-sm text-muted-foreground">{t('booking.confirmed')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            <div className="text-sm text-muted-foreground">{t('booking.completed')}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.revenue)}</div>
            <div className="text-sm text-muted-foreground">{t('booking.today_revenue')}</div>
          </CardContent>
        </Card>
      </div>

      {/* Bookings Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('booking.client')}</TableHead>
                <TableHead>{t('booking.service')}</TableHead>
                <TableHead>{t('booking.master')}</TableHead>
                <TableHead>{t('booking.date_time')}</TableHead>
                <TableHead>{t('booking.price')}</TableHead>
                <TableHead>{t('booking.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <UserIcon className="w-4 h-4" />
                      <span>Client #{booking.clientId?.slice(-6)}</span>
                    </div>
                  </TableCell>
                  <TableCell>Service #{booking.serviceId.slice(-6)}</TableCell>
                  <TableCell>Master #{booking.masterId.slice(-6)}</TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <CalendarIcon className="w-4 h-4" />
                      <span>{formatDate(booking.bookingDate)}</span>
                    </div>
                    <div className="flex items-center space-x-1 text-sm text-muted-foreground">
                      <ClockIcon className="w-3 h-3" />
                      <span>{formatTime(booking.startTime)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{formatCurrency(booking.finalPrice)}</div>
                    {booking.discountAmount > 0 && (
                      <div className="text-sm text-green-600">
                        -{formatCurrency(booking.discountAmount)} {t('booking.discount')}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(booking.status)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end space-x-1">
                      {getStatusActions(booking)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Booking Details Modal */}
      {selectedBooking && (
        <BookingDetailsModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  )
}

interface BookingDetailsModalProps {
  booking: Booking
  onClose: () => void
}

function BookingDetailsModal({ booking, onClose }: BookingDetailsModalProps) {
  const { t } = useTranslation()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 bg-background rounded-lg shadow-lg p-6 w-full max-w-md mx-4">
        <h3 className="text-lg font-semibold mb-4">{t('booking.details')}</h3>
        
        <div className="space-y-3">
          <div>
            <span className="font-medium">{t('booking.id')}:</span>
            <span className="ml-2">{booking.id.slice(-8)}</span>
          </div>
          
          <div>
            <span className="font-medium">{t('booking.date')}:</span>
            <span className="ml-2">{formatDate(booking.bookingDate)}</span>
          </div>
          
          <div>
            <span className="font-medium">{t('booking.time')}:</span>
            <span className="ml-2">{formatTime(booking.startTime)} - {formatTime(booking.endTime)}</span>
          </div>
          
          <div>
            <span className="font-medium">{t('booking.duration')}:</span>
            <span className="ml-2">{booking.duration} {t('service.minutes')}</span>
          </div>
          
          <div>
            <span className="font-medium">{t('booking.price')}:</span>
            <span className="ml-2">{formatCurrency(booking.finalPrice)}</span>
          </div>
          
          {booking.notes && (
            <div>
              <span className="font-medium">{t('booking.notes')}:</span>
              <p className="mt-1 text-sm text-muted-foreground">{booking.notes}</p>
            </div>
          )}
          
          {booking.clientNotes && (
            <div>
              <span className="font-medium">{t('booking.client_notes')}:</span>
              <p className="mt-1 text-sm text-muted-foreground">{booking.clientNotes}</p>
            </div>
          )}
        </div>
        
        <div className="flex justify-end mt-6">
          <Button onClick={onClose}>{t('common.close')}</Button>
        </div>
      </div>
    </div>
  )
}
