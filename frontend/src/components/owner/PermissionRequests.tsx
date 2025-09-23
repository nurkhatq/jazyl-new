import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { PermissionRequest } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectItem } from '@/components/ui/select'
import { 
  ShieldIcon, 
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  UserIcon,
  CalendarIcon
} from 'lucide-react'
import { formatDate } from '@/lib/utils'

export default function PermissionRequests() {
  const { t } = useTranslation()
  const [requests, setRequests] = useState<PermissionRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')

  useEffect(() => {
    loadPermissionRequests()
  }, [statusFilter])

  const loadPermissionRequests = async () => {
    try {
      setIsLoading(true)
      // Mock permission requests data
      const mockRequests: PermissionRequest[] = [
        {
          id: '1',
          masterId: 'master-1',
          permission: 'manage_bookings',
          requestReason: 'I need to manage my own bookings and schedule',
          status: 'pending',
          requestedAt: '2024-01-15T10:30:00Z',
        },
        {
          id: '2',
          masterId: 'master-2',
          permission: 'view_client_data',
          requestReason: 'To provide better personalized service to clients',
          status: 'approved',
          requestedAt: '2024-01-10T14:20:00Z',
          reviewedAt: '2024-01-12T09:15:00Z',
          reviewedBy: 'owner-1',
          reviewNotes: 'Approved for client communication purposes'
        },
        {
          id: '3',
          masterId: 'master-3',
          permission: 'manage_services',
          requestReason: 'To update service descriptions and pricing',
          status: 'rejected',
          requestedAt: '2024-01-08T16:45:00Z',
          reviewedAt: '2024-01-09T11:30:00Z',
          reviewedBy: 'owner-1',
          reviewNotes: 'Service management is restricted to owners only'
        },
        {
          id: '4',
          masterId: 'master-4',
          permission: 'view_analytics',
          requestReason: 'To track my performance and improve service quality',
          status: 'pending',
          requestedAt: '2024-01-14T12:00:00Z',
        },
        {
          id: '5',
          masterId: 'master-5',
          permission: 'manage_discounts',
          requestReason: 'To offer special discounts to loyal clients',
          status: 'approved',
          requestedAt: '2024-01-05T08:30:00Z',
          reviewedAt: '2024-01-07T15:45:00Z',
          reviewedBy: 'owner-1',
          reviewNotes: 'Approved with 10% discount limit'
        }
      ]
      setRequests(mockRequests)
    } catch (error) {
      console.error('Error loading permission requests:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleApproveRequest = async (requestId: string, notes?: string) => {
    try {
      await apiClient.approvePermissionRequest(requestId, notes)
      await loadPermissionRequests()
    } catch (error) {
      console.error('Error approving permission request:', error)
    }
  }

  const handleRejectRequest = async (requestId: string, notes?: string) => {
    try {
      await apiClient.rejectPermissionRequest(requestId, notes)
      await loadPermissionRequests()
    } catch (error) {
      console.error('Error rejecting permission request:', error)
    }
  }

  const getStatusBadge = (status: PermissionRequest['status']) => {
    const statusConfig = {
      pending: { variant: 'secondary' as const, label: t('permission.status.pending'), icon: ClockIcon },
      approved: { variant: 'default' as const, label: t('permission.status.approved'), icon: CheckCircleIcon },
      rejected: { variant: 'destructive' as const, label: t('permission.status.rejected'), icon: XCircleIcon },
    }

    const config = statusConfig[status]
    const Icon = config.icon

    return (
      <Badge variant={config.variant} className="flex items-center space-x-1">
        <Icon className="w-3 h-3" />
        <span>{config.label}</span>
      </Badge>
    )
  }

  const getPermissionLabel = (permission: string) => {
    const permissionLabels = {
      'manage_bookings': t('permission.manage_bookings'),
      'view_client_data': t('permission.view_client_data'),
      'manage_services': t('permission.manage_services'),
      'view_analytics': t('permission.view_analytics'),
      'manage_discounts': t('permission.manage_discounts'),
      'manage_masters': t('permission.manage_masters'),
      'manage_theme': t('permission.manage_theme'),
    }

    return permissionLabels[permission as keyof typeof permissionLabels] || permission
  }

  const filteredRequests = requests.filter(request => {
    if (statusFilter === 'all') return true
    return request.status === statusFilter
  })

  const getStats = () => {
    return {
      total: requests.length,
      pending: requests.filter(r => r.status === 'pending').length,
      approved: requests.filter(r => r.status === 'approved').length,
      rejected: requests.filter(r => r.status === 'rejected').length,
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
        <h2 className="text-2xl font-bold">{t('owner.permissions.title')}</h2>
        <div className="flex items-center space-x-2">
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)}>
            <SelectItem value="all">{t('permission.all_statuses')}</SelectItem>
            <SelectItem value="pending">{t('permission.status.pending')}</SelectItem>
            <SelectItem value="approved">{t('permission.status.approved')}</SelectItem>
            <SelectItem value="rejected">{t('permission.status.rejected')}</SelectItem>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <ShieldIcon className="w-5 h-5 text-blue-600" />
              <div>
                <div className="text-2xl font-bold">{stats.total}</div>
                <div className="text-sm text-muted-foreground">{t('permission.total_requests')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <ClockIcon className="w-5 h-5 text-yellow-600" />
              <div>
                <div className="text-2xl font-bold">{stats.pending}</div>
                <div className="text-sm text-muted-foreground">{t('permission.pending')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <CheckCircleIcon className="w-5 h-5 text-green-600" />
              <div>
                <div className="text-2xl font-bold">{stats.approved}</div>
                <div className="text-sm text-muted-foreground">{t('permission.approved')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <XCircleIcon className="w-5 h-5 text-red-600" />
              <div>
                <div className="text-2xl font-bold">{stats.rejected}</div>
                <div className="text-sm text-muted-foreground">{t('permission.rejected')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Requests Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('permission.master')}</TableHead>
                <TableHead>{t('permission.permission')}</TableHead>
                <TableHead>{t('permission.reason')}</TableHead>
                <TableHead>{t('permission.requested_at')}</TableHead>
                <TableHead>{t('permission.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRequests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <UserIcon className="w-4 h-4" />
                      <span>Master #{request.masterId.slice(-6)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {getPermissionLabel(request.permission)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-xs truncate" title={request.requestReason}>
                      {request.requestReason}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <CalendarIcon className="w-4 h-4" />
                      <span className="text-sm">{formatDate(request.requestedAt)}</span>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(request.status)}</TableCell>
                  <TableCell className="text-right">
                    {request.status === 'pending' ? (
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const notes = prompt(t('permission.approval_notes'))
                            if (notes !== null) {
                              handleApproveRequest(request.id, notes)
                            }
                          }}
                        >
                          <CheckCircleIcon className="w-4 h-4 mr-1" />
                          {t('permission.approve')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const notes = prompt(t('permission.rejection_notes'))
                            if (notes !== null) {
                              handleRejectRequest(request.id, notes)
                            }
                          }}
                        >
                          <XCircleIcon className="w-4 h-4 mr-1" />
                          {t('permission.reject')}
                        </Button>
                      </div>
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        {request.reviewedAt && (
                          <div>
                            {t('permission.reviewed_on')}: {formatDate(request.reviewedAt)}
                          </div>
                        )}
                        {request.reviewNotes && (
                          <div className="max-w-xs truncate" title={request.reviewNotes}>
                            {request.reviewNotes}
                          </div>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {filteredRequests.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <ShieldIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">{t('permission.no_requests')}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
