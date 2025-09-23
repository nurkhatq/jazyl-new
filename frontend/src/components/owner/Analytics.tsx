import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectItem } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { 
  TrendingUpIcon, 
  TrendingDownIcon,
  UsersIcon,
  CalendarIcon,
  DollarSignIcon,
  StarIcon,
  BarChart3Icon,
  PieChartIcon
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface AnalyticsData {
  period: string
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
  topServices: Array<{
    id: string
    name: string
    bookings: number
    revenue: number
  }>
  topMasters: Array<{
    id: string
    name: string
    bookings: number
    rating: number
    revenue: number
  }>
  monthlyStats: Array<{
    month: string
    revenue: number
    bookings: number
  }>
}

export default function Analytics() {
  const { t } = useTranslation()
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [selectedPeriod, setSelectedPeriod] = useState('30d')

  useEffect(() => {
    loadAnalytics()
  }, [selectedPeriod])

  const loadAnalytics = async () => {
    try {
      setIsLoading(true)
      // Mock analytics data
      const mockData: AnalyticsData = {
        period: selectedPeriod,
        revenue: {
          total: 450000,
          change: 12.5,
          trend: 'up'
        },
        bookings: {
          total: 156,
          change: 8.2,
          trend: 'up'
        },
        clients: {
          total: 89,
          new: 23,
          change: 15.3,
          trend: 'up'
        },
        masters: {
          total: 8,
          active: 7,
          averageRating: 4.7
        },
        topServices: [
          { id: '1', name: 'Haircut & Styling', bookings: 45, revenue: 135000 },
          { id: '2', name: 'Beard Trim', bookings: 32, revenue: 96000 },
          { id: '3', name: 'Hair Coloring', bookings: 18, revenue: 108000 },
          { id: '4', name: 'Facial Treatment', bookings: 25, revenue: 75000 },
          { id: '5', name: 'Manicure', bookings: 12, revenue: 36000 }
        ],
        topMasters: [
          { id: '1', name: 'Aidar Zhumabayev', bookings: 42, rating: 4.9, revenue: 126000 },
          { id: '2', name: 'Askar Kenzhebayev', bookings: 38, rating: 4.8, revenue: 114000 },
          { id: '3', name: 'Daulet Nurmagambetov', bookings: 35, rating: 4.7, revenue: 105000 },
          { id: '4', name: 'Erik Suleimenov', bookings: 28, rating: 4.6, revenue: 84000 },
          { id: '5', name: 'Farid Karimov', bookings: 24, rating: 4.5, revenue: 72000 }
        ],
        monthlyStats: [
          { month: 'Jan', revenue: 380000, bookings: 142 },
          { month: 'Feb', revenue: 420000, bookings: 148 },
          { month: 'Mar', revenue: 450000, bookings: 156 },
          { month: 'Apr', revenue: 410000, bookings: 145 },
          { month: 'May', revenue: 480000, bookings: 168 },
          { month: 'Jun', revenue: 520000, bookings: 175 }
        ]
      }
      setAnalytics(mockData)
    } catch (error) {
      console.error('Error loading analytics:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getTrendIcon = (trend: 'up' | 'down') => {
    return trend === 'up' ? (
      <TrendingUpIcon className="w-4 h-4 text-green-600" />
    ) : (
      <TrendingDownIcon className="w-4 h-4 text-red-600" />
    )
  }

  const getTrendColor = (trend: 'up' | 'down') => {
    return trend === 'up' ? 'text-green-600' : 'text-red-600'
  }

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  if (!analytics) {
    return <div className="text-center py-8">{t('analytics.no_data')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.analytics.title')}</h2>
        <div className="flex items-center space-x-2">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectItem value="7d">{t('analytics.last_7_days')}</SelectItem>
            <SelectItem value="30d">{t('analytics.last_30_days')}</SelectItem>
            <SelectItem value="90d">{t('analytics.last_90_days')}</SelectItem>
            <SelectItem value="1y">{t('analytics.last_year')}</SelectItem>
          </Select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('analytics.revenue')}</p>
                <p className="text-2xl font-bold">{formatCurrency(analytics.revenue.total)}</p>
              </div>
              <DollarSignIcon className="h-8 w-8 text-green-600" />
            </div>
            <div className="flex items-center space-x-1 mt-2">
              {getTrendIcon(analytics.revenue.trend)}
              <span className={`text-sm ${getTrendColor(analytics.revenue.trend)}`}>
                {analytics.revenue.change > 0 ? '+' : ''}{analytics.revenue.change}%
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('analytics.bookings')}</p>
                <p className="text-2xl font-bold">{analytics.bookings.total}</p>
              </div>
              <CalendarIcon className="h-8 w-8 text-blue-600" />
            </div>
            <div className="flex items-center space-x-1 mt-2">
              {getTrendIcon(analytics.bookings.trend)}
              <span className={`text-sm ${getTrendColor(analytics.bookings.trend)}`}>
                {analytics.bookings.change > 0 ? '+' : ''}{analytics.bookings.change}%
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('analytics.clients')}</p>
                <p className="text-2xl font-bold">{analytics.clients.total}</p>
              </div>
              <UsersIcon className="h-8 w-8 text-purple-600" />
            </div>
            <div className="flex items-center space-x-1 mt-2">
              {getTrendIcon(analytics.clients.trend)}
              <span className={`text-sm ${getTrendColor(analytics.clients.trend)}`}>
                {analytics.clients.change > 0 ? '+' : ''}{analytics.clients.change}%
              </span>
              <span className="text-xs text-muted-foreground">({analytics.clients.new} {t('analytics.new')})</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t('analytics.average_rating')}</p>
                <p className="text-2xl font-bold">{analytics.masters.averageRating}</p>
              </div>
              <StarIcon className="h-8 w-8 text-yellow-600" />
            </div>
            <div className="flex items-center space-x-1 mt-2">
              <span className="text-sm text-muted-foreground">
                {analytics.masters.active}/{analytics.masters.total} {t('analytics.active_masters')}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Services */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3Icon className="w-5 h-5" />
              <span>{t('analytics.top_services')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {analytics.topServices.map((service, index) => (
                <div key={service.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{service.name}</p>
                      <p className="text-sm text-muted-foreground">{service.bookings} {t('analytics.bookings')}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(service.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Top Masters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <UsersIcon className="w-5 h-5" />
              <span>{t('analytics.top_masters')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {analytics.topMasters.map((master, index) => (
                <div key={master.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{master.name}</p>
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center space-x-1">
                          <StarIcon className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          <span className="text-sm">{master.rating}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">{master.bookings} {t('analytics.bookings')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(master.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <PieChartIcon className="w-5 h-5" />
            <span>{t('analytics.monthly_revenue')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics.monthlyStats.map((stat, index) => (
              <div key={stat.month} className="flex items-center space-x-4">
                <div className="w-12 text-sm font-medium">{stat.month}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span>{formatCurrency(stat.revenue)}</span>
                    <span className="text-muted-foreground">{stat.bookings} {t('analytics.bookings')}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full" 
                      style={{ 
                        width: `${(stat.revenue / Math.max(...analytics.monthlyStats.map(s => s.revenue))) * 100}%` 
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
