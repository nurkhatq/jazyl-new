'use client'

import React, { useState } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  CalendarIcon, 
  ClockIcon, 
  StarIcon, 
  UsersIcon,
  CheckCircleIcon,
  XCircleIcon,
  AlertCircleIcon
} from 'lucide-react'

export default function MasterDashboard() {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState('schedule')

  // Mock data
  const todayBookings = [
    {
      id: '1',
      clientName: 'Айша Толеуова',
      serviceName: 'Стрижка и укладка',
      time: '10:00',
      duration: 60,
      status: 'confirmed',
      phone: '+7 777 123 4567'
    },
    {
      id: '2',
      clientName: 'Марат Абдуллаев',
      serviceName: 'Окрашивание волос',
      time: '14:00',
      duration: 120,
      status: 'confirmed',
      phone: '+7 777 234 5678'
    },
    {
      id: '3',
      clientName: 'Жанар Касымова',
      serviceName: 'Маникюр',
      time: '16:30',
      duration: 90,
      status: 'pending',
      phone: '+7 777 345 6789'
    }
  ]

  const stats = {
    todayBookings: 3,
    completedToday: 1,
    pendingToday: 1,
    totalEarnings: 24000,
    averageRating: 4.8,
    totalReviews: 156
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return <Badge variant="default" className="bg-green-100 text-green-800">Подтверждено</Badge>
      case 'pending':
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Ожидает</Badge>
      case 'completed':
        return <Badge variant="outline" className="bg-blue-100 text-blue-800">Завершено</Badge>
      case 'cancelled':
        return <Badge variant="destructive">Отменено</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Мастер Панель</h1>
          <p className="text-gray-600 mt-2">Управляйте своими записями и расписанием</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Записи сегодня</CardTitle>
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.todayBookings}</div>
              <p className="text-xs text-muted-foreground">
                {stats.completedToday} завершено, {stats.pendingToday} ожидает
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Заработок сегодня</CardTitle>
              <ClockIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalEarnings.toLocaleString()} ₸</div>
              <p className="text-xs text-muted-foreground">
                +12% с прошлой недели
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Рейтинг</CardTitle>
              <StarIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageRating}</div>
              <p className="text-xs text-muted-foreground">
                {stats.totalReviews} отзывов
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Клиенты</CardTitle>
              <UsersIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">45</div>
              <p className="text-xs text-muted-foreground">
                +3 новых на этой неделе
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="schedule">Расписание</TabsTrigger>
            <TabsTrigger value="bookings">Записи</TabsTrigger>
            <TabsTrigger value="services">Услуги</TabsTrigger>
            <TabsTrigger value="profile">Профиль</TabsTrigger>
          </TabsList>

          {/* Schedule Tab */}
          <TabsContent value="schedule" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Сегодняшние записи</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {todayBookings.map((booking) => (
                    <div key={booking.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="text-sm font-medium">{booking.time}</div>
                        <div>
                          <div className="font-medium">{booking.clientName}</div>
                          <div className="text-sm text-gray-500">{booking.serviceName}</div>
                          <div className="text-sm text-gray-500">{booking.phone}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {getStatusBadge(booking.status)}
                        <Button size="sm" variant="outline">
                          {booking.status === 'confirmed' ? 'Начать' : 'Подтвердить'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bookings Tab */}
          <TabsContent value="bookings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Все записи</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500">
                  Здесь будут отображаться все ваши записи
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Services Tab */}
          <TabsContent value="services" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Мои услуги</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500">
                  Здесь будут отображаться ваши услуги
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Профиль мастера</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500">
                  Здесь будут настройки вашего профиля
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
