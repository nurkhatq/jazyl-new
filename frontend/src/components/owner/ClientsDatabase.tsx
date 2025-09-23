import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { 
  UsersIcon, 
  SearchIcon, 
  EyeIcon,
  PhoneIcon,
  MailIcon,
  CalendarIcon,
  StarIcon,
  TrendingUpIcon,
  FilterIcon
} from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Client {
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

export default function ClientsDatabase() {
  const { t } = useTranslation()
  const [clients, setClients] = useState<Client[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'vip'>('all')
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [sortBy, setSortBy] = useState<'name' | 'totalSpent' | 'totalBookings' | 'lastVisit'>('totalSpent')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    loadClients()
  }, [])

  const loadClients = async () => {
    try {
      setIsLoading(true)
      // Mock clients data
      const mockClients: Client[] = [
        {
          id: '1',
          name: 'Aidar Kenzhebayev',
          email: 'aidar.kenzhebayev@email.com',
          phone: '+7 701 123 4567',
          totalBookings: 15,
          totalSpent: 75000,
          lastVisit: '2024-01-15T14:30:00Z',
          averageRating: 4.8,
          favoriteMaster: 'Aidar Zhumabayev',
          favoriteService: 'Haircut & Styling',
          status: 'vip',
          joinDate: '2023-06-15T10:00:00Z',
          notes: 'Prefers morning appointments, allergic to certain hair products'
        },
        {
          id: '2',
          name: 'Askar Nurmagambetov',
          email: 'askar.nur@email.com',
          phone: '+7 702 234 5678',
          totalBookings: 8,
          totalSpent: 32000,
          lastVisit: '2024-01-12T16:00:00Z',
          averageRating: 4.6,
          favoriteMaster: 'Askar Kenzhebayev',
          favoriteService: 'Beard Trim',
          status: 'active',
          joinDate: '2023-09-20T14:30:00Z'
        },
        {
          id: '3',
          name: 'Daulet Suleimenov',
          email: 'daulet.sul@email.com',
          phone: '+7 703 345 6789',
          totalBookings: 3,
          totalSpent: 12000,
          lastVisit: '2024-01-05T11:00:00Z',
          averageRating: 4.5,
          favoriteMaster: 'Daulet Nurmagambetov',
          favoriteService: 'Hair Coloring',
          status: 'active',
          joinDate: '2023-12-01T09:15:00Z'
        },
        {
          id: '4',
          name: 'Erik Karimov',
          email: 'erik.karimov@email.com',
          phone: '+7 704 456 7890',
          totalBookings: 12,
          totalSpent: 48000,
          lastVisit: '2023-12-28T13:45:00Z',
          averageRating: 4.7,
          favoriteMaster: 'Erik Suleimenov',
          favoriteService: 'Facial Treatment',
          status: 'active',
          joinDate: '2023-07-10T16:20:00Z',
          notes: 'Regular customer, always tips well'
        },
        {
          id: '5',
          name: 'Farid Zhumabayev',
          email: 'farid.zhu@email.com',
          phone: '+7 705 567 8901',
          totalBookings: 1,
          totalSpent: 3000,
          lastVisit: '2023-11-15T10:30:00Z',
          averageRating: 4.2,
          favoriteMaster: 'Farid Karimov',
          favoriteService: 'Manicure',
          status: 'inactive',
          joinDate: '2023-11-15T10:30:00Z'
        }
      ]
      setClients(mockClients)
    } catch (error) {
      console.error('Error loading clients:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusBadge = (status: Client['status']) => {
    const statusConfig = {
      active: { variant: 'default' as const, label: t('client.status.active') },
      inactive: { variant: 'secondary' as const, label: t('client.status.inactive') },
      vip: { variant: 'default' as const, label: t('client.status.vip'), className: 'bg-yellow-500' },
    }

    const config = statusConfig[status]
    return (
      <Badge 
        variant={config.variant} 
        className={status === 'vip' ? 'bg-yellow-500 hover:bg-yellow-600' : ''}
      >
        {config.label}
      </Badge>
    )
  }

  const filteredAndSortedClients = clients
    .filter(client => {
      const matchesSearch = client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           client.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           client.phone?.includes(searchTerm)
      
      const matchesStatus = statusFilter === 'all' || client.status === statusFilter
      
      return matchesSearch && matchesStatus
    })
    .sort((a, b) => {
      let aValue: any, bValue: any
      
      switch (sortBy) {
        case 'name':
          aValue = a.name
          bValue = b.name
          break
        case 'totalSpent':
          aValue = a.totalSpent
          bValue = b.totalSpent
          break
        case 'totalBookings':
          aValue = a.totalBookings
          bValue = b.totalBookings
          break
        case 'lastVisit':
          aValue = new Date(a.lastVisit || 0)
          bValue = new Date(b.lastVisit || 0)
          break
        default:
          return 0
      }
      
      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1
      } else {
        return aValue < bValue ? 1 : -1
      }
    })

  const getStats = () => {
    return {
      total: clients.length,
      active: clients.filter(c => c.status === 'active').length,
      vip: clients.filter(c => c.status === 'vip').length,
      inactive: clients.filter(c => c.status === 'inactive').length,
      totalRevenue: clients.reduce((sum, c) => sum + c.totalSpent, 0),
      averageSpent: clients.length > 0 ? clients.reduce((sum, c) => sum + c.totalSpent, 0) / clients.length : 0
    }
  }

  const stats = getStats()

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.clients.title')}</h2>
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <FilterIcon className="w-4 h-4 mr-2" />
            {t('client.export')}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <UsersIcon className="w-5 h-5 text-blue-600" />
              <div>
                <div className="text-2xl font-bold">{stats.total}</div>
                <div className="text-sm text-muted-foreground">{t('client.total_clients')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <TrendingUpIcon className="w-5 h-5 text-green-600" />
              <div>
                <div className="text-2xl font-bold">{stats.active}</div>
                <div className="text-sm text-muted-foreground">{t('client.active')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <StarIcon className="w-5 h-5 text-yellow-600" />
              <div>
                <div className="text-2xl font-bold">{stats.vip}</div>
                <div className="text-sm text-muted-foreground">{t('client.vip')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-gray-400 rounded" />
              <div>
                <div className="text-2xl font-bold">{stats.inactive}</div>
                <div className="text-sm text-muted-foreground">{t('client.inactive')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-green-500 rounded" />
              <div>
                <div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div>
                <div className="text-sm text-muted-foreground">{t('client.total_revenue')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-blue-500 rounded" />
              <div>
                <div className="text-2xl font-bold">{formatCurrency(Math.round(stats.averageSpent))}</div>
                <div className="text-sm text-muted-foreground">{t('client.avg_spent')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t('client.search_placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
            <SelectItem value="all">{t('client.all_statuses')}</SelectItem>
            <SelectItem value="active">{t('client.status.active')}</SelectItem>
            <SelectItem value="vip">{t('client.status.vip')}</SelectItem>
            <SelectItem value="inactive">{t('client.status.inactive')}</SelectItem>
          </Select>
          
          <Select value={sortBy} onValueChange={(value) => setSortBy(value as any)}>
            <SelectItem value="totalSpent">{t('client.sort_by_spent')}</SelectItem>
            <SelectItem value="totalBookings">{t('client.sort_by_bookings')}</SelectItem>
            <SelectItem value="lastVisit">{t('client.sort_by_last_visit')}</SelectItem>
            <SelectItem value="name">{t('client.sort_by_name')}</SelectItem>
          </Select>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </Button>
        </div>
      </div>

      {/* Clients Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('client.name')}</TableHead>
                <TableHead>{t('client.contact')}</TableHead>
                <TableHead>{t('client.bookings')}</TableHead>
                <TableHead>{t('client.total_spent')}</TableHead>
                <TableHead>{t('client.last_visit')}</TableHead>
                <TableHead>{t('client.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedClients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{client.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {t('client.member_since')}: {formatDate(client.joinDate)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {client.email && (
                        <div className="flex items-center space-x-1 text-sm">
                          <MailIcon className="w-3 h-3" />
                          <span>{client.email}</span>
                        </div>
                      )}
                      {client.phone && (
                        <div className="flex items-center space-x-1 text-sm">
                          <PhoneIcon className="w-3 h-3" />
                          <span>{client.phone}</span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-center">
                      <div className="font-medium">{client.totalBookings}</div>
                      <div className="text-sm text-muted-foreground">
                        {client.averageRating > 0 && (
                          <div className="flex items-center justify-center space-x-1">
                            <StarIcon className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                            <span>{client.averageRating}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{formatCurrency(client.totalSpent)}</div>
                    {client.favoriteService && (
                      <div className="text-xs text-muted-foreground">
                        {t('client.fav_service')}: {client.favoriteService}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {client.lastVisit ? (
                      <div className="flex items-center space-x-1">
                        <CalendarIcon className="w-4 h-4" />
                        <span className="text-sm">{formatDate(client.lastVisit)}</span>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">{t('client.no_visits')}</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(client.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedClient(client)}
                    >
                      <EyeIcon className="w-4 h-4 mr-1" />
                      {t('common.view')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Client Details Modal */}
      {selectedClient && (
        <Dialog open={!!selectedClient} onOpenChange={() => setSelectedClient(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selectedClient.name}</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.email')}</label>
                  <p className="text-sm">{selectedClient.email || t('client.not_provided')}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.phone')}</label>
                  <p className="text-sm">{selectedClient.phone || t('client.not_provided')}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.total_bookings')}</label>
                  <p className="text-sm font-medium">{selectedClient.totalBookings}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.total_spent')}</label>
                  <p className="text-sm font-medium">{formatCurrency(selectedClient.totalSpent)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.average_rating')}</label>
                  <div className="flex items-center space-x-1">
                    <StarIcon className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm font-medium">{selectedClient.averageRating}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground">{t('client.status')}</label>
                  {getStatusBadge(selectedClient.status)}
                </div>
              </div>

              {/* Preferences */}
              {(selectedClient.favoriteMaster || selectedClient.favoriteService) && (
                <div>
                  <h4 className="font-medium mb-2">{t('client.preferences')}</h4>
                  <div className="grid grid-cols-2 gap-4">
                    {selectedClient.favoriteMaster && (
                      <div>
                        <label className="block text-sm font-medium text-muted-foreground">{t('client.favorite_master')}</label>
                        <p className="text-sm">{selectedClient.favoriteMaster}</p>
                      </div>
                    )}
                    {selectedClient.favoriteService && (
                      <div>
                        <label className="block text-sm font-medium text-muted-foreground">{t('client.favorite_service')}</label>
                        <p className="text-sm">{selectedClient.favoriteService}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notes */}
              {selectedClient.notes && (
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">{t('client.notes')}</label>
                  <p className="text-sm bg-gray-50 p-3 rounded-md">{selectedClient.notes}</p>
                </div>
              )}

              {/* Timeline */}
              <div>
                <h4 className="font-medium mb-2">{t('client.timeline')}</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t('client.last_visit')}</span>
                    <span>{selectedClient.lastVisit ? formatDate(selectedClient.lastVisit) : t('client.no_visits')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t('client.member_since')}</span>
                    <span>{formatDate(selectedClient.joinDate)}</span>
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
