// frontend/src/components/owner/MastersManagement.tsx
'use client'

import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Master, MasterService, Service } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Switch } from '@/components/ui/switch'
import { 
  UserPlusIcon, 
  EditIcon, 
  TrashIcon, 
  SettingsIcon, 
  CalendarIcon,
  UserIcon,
  StarIcon,
  CheckCircleIcon,
  XCircleIcon
} from 'lucide-react'

export default function MastersManagement() {
  const { t } = useTranslation()
  const [masters, setMasters] = useState<Master[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMaster, setSelectedMaster] = useState<Master | null>(null)
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false)
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false)

  useEffect(() => {
    loadMasters()
    loadServices()
  }, [])

  const loadMasters = async () => {
    try {
      setLoading(true)
      const data = await apiClient.getMasters()
      setMasters(data)
    } catch (error) {
      console.error('Failed to load masters:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadServices = async () => {
    try {
      const data = await apiClient.getServices()
      setServices(data)
    } catch (error) {
      console.error('Failed to load services:', error)
    }
  }

  const handleToggleMasterStatus = async (master: Master) => {
    try {
      await apiClient.updateMaster(master.id, { isActive: !master.isActive })
      await loadMasters()
    } catch (error) {
      console.error('Failed to update master status:', error)
    }
  }

  const handleDeleteMaster = async (masterId: string) => {
    if (!confirm(t('owner.masters.confirmDelete'))) return
    
    try {
      await apiClient.deleteMaster(masterId)
      await loadMasters()
    } catch (error) {
      console.error('Failed to delete master:', error)
    }
  }

  const handleAssignServices = async (masterId: string, serviceIds: string[]) => {
    try {
      const assignments = serviceIds.map(serviceId => ({
        serviceId,
        customPrice: undefined,
        customDuration: undefined
      }))
      
      await apiClient.assignServicesToMaster(masterId, assignments)
      setIsServiceModalOpen(false)
      await loadMasters()
    } catch (error) {
      console.error('Failed to assign services:', error)
    }
  }

  const filteredMasters = masters.filter(master =>
    master.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    master.email?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t('owner.masters.title')}</h2>
        <Button>
          <UserPlusIcon className="mr-2 h-4 w-4" />
          {t('owner.masters.addMaster')}
        </Button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t('owner.masters.totalMasters')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{masters.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t('owner.masters.active')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {masters.filter(m => m.isActive).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t('owner.masters.averageRating')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center">
              <StarIcon className="h-5 w-5 text-yellow-500 mr-1" />
              {(masters.reduce((sum, m) => sum + m.rating, 0) / masters.length || 0).toFixed(1)}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t('owner.masters.servicesAssigned')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {masters.reduce((sum, m) => sum + (m.services?.length || 0), 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardHeader>
          <Input
            placeholder={t('common.search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm"
          />
        </CardHeader>
      </Card>

      {/* Masters Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t('owner.masters.list')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('owner.masters.name')}</TableHead>
                <TableHead>{t('owner.masters.specialization')}</TableHead>
                <TableHead>{t('owner.masters.rating')}</TableHead>
                <TableHead>{t('owner.masters.services')}</TableHead>
                <TableHead>{t('owner.masters.status')}</TableHead>
                <TableHead>{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMasters.map(master => (
                <TableRow key={master.id}>
                  <TableCell>
                    <div className="flex items-center space-x-3">
                      {master.avatarUrl ? (
                        <img
                          src={master.avatarUrl}
                          alt={master.displayName}
                          className="h-10 w-10 rounded-full"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                          <UserIcon className="h-5 w-5 text-gray-500" />
                        </div>
                      )}
                      <div>
                        <div className="font-medium">{master.displayName}</div>
                        <div className="text-sm text-gray-500">{master.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{master.specialization || '-'}</TableCell>
                  <TableCell>
                    <div className="flex items-center">
                      <StarIcon className="h-4 w-4 text-yellow-500 mr-1" />
                      <span>{master.rating.toFixed(1)}</span>
                      <span className="text-sm text-gray-500 ml-1">
                        ({master.totalReviews})
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {master.services?.length || 0} {t('owner.masters.assigned')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={master.isActive}
                      onCheckedChange={() => handleToggleMasterStatus(master)}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setSelectedMaster(master)
                          setIsServiceModalOpen(true)
                        }}
                      >
                        <SettingsIcon className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setSelectedMaster(master)
                          setIsPermissionModalOpen(true)
                        }}
                      >
                        <CheckCircleIcon className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon">
                        <CalendarIcon className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon">
                        <EditIcon className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteMaster(master.id)}
                      >
                        <TrashIcon className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Service Assignment Modal */}
      <Dialog open={isServiceModalOpen} onOpenChange={setIsServiceModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {t('owner.masters.assignServices')} - {selectedMaster?.displayName}
            </DialogTitle>
          </DialogHeader>
          {selectedMaster && (
            <ServiceAssignmentForm
              master={selectedMaster}
              services={services}
              onSave={(serviceIds) => handleAssignServices(selectedMaster.id, serviceIds)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Permission Management Modal */}
      <Dialog open={isPermissionModalOpen} onOpenChange={setIsPermissionModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {t('owner.masters.permissions')} - {selectedMaster?.displayName}
            </DialogTitle>
          </DialogHeader>
          {selectedMaster && (
            <PermissionManagementForm
              master={selectedMaster}
              onSave={(permissions: string[]) => {
                // Handle permission update
                setIsPermissionModalOpen(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ServiceAssignmentForm({ master, services, onSave }: { master: Master; services: Service[]; onSave: (serviceIds: string[]) => void }) {
  const { t, i18n } = useTranslation()
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [masterServices, setMasterServices] = useState<MasterService[]>([])

  useEffect(() => {
    if (master) {
      loadMasterServices()
    }
  }, [master])

  const loadMasterServices = async () => {
    if (!master) return
    try {
      const data = await apiClient.getMasterServices(master.id)
      setMasterServices(data)
      setSelectedServices(data.map(ms => ms.serviceId))
    } catch (error) {
      console.error('Failed to load master services:', error)
    }
  }

  const handleToggleService = (serviceId: string) => {
    setSelectedServices(prev =>
      prev.includes(serviceId)
        ? prev.filter(id => id !== serviceId)
        : [...prev, serviceId]
    )
  }

  const handleSave = () => {
    if (master) {
      onSave(selectedServices)
    }
  }

  return (
    <div className="space-y-4">
      <div className="max-h-96 overflow-y-auto space-y-2">
        {services.map((service: Service) => {
          const isAssigned = selectedServices.includes(service.id)
          const masterService = masterServices.find(ms => ms.serviceId === service.id)
          
          return (
            <Card
              key={service.id}
              className={`cursor-pointer transition-colors ${
                isAssigned ? 'bg-blue-50 border-blue-300' : ''
              }`}
              onClick={() => handleToggleService(service.id)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      checked={isAssigned}
                      onChange={() => {}}
                      className="h-4 w-4"
                    />
                    <div>
                      <div className="font-medium">{service.name[i18n.language as keyof typeof service.name] || service.name.en}</div>
                      <div className="text-sm text-gray-500">
                        {service.basePrice} {t('common.currency')} • {service.baseDuration} {t('common.minutes')}
                      </div>
                    </div>
                  </div>
                  {masterService && (
                    <div className="text-sm">
                      {masterService.customPrice && (
                        <Badge variant="secondary">
                          {t('owner.masters.customPrice')}: {masterService.customPrice} {t('common.currency')}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
      
      <div className="flex justify-end space-x-2">
        <Button variant="outline" onClick={() => setSelectedServices([])}>
          {t('common.clear')}
        </Button>
        <Button onClick={handleSave}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  )
}

// Permission Management Component
function PermissionManagementForm({ master, onSave }: { master: Master; onSave: (permissions: string[]) => void }) {
  const { t } = useTranslation()
  const [permissions, setPermissions] = useState<Record<string, boolean>>({})

  const permissionGroups = {
    profile: [
      'edit_own_profile',
      'upload_photo',
      'edit_description'
    ],
    schedule: [
      'edit_schedule',
      'manage_breaks',
      'set_availability'
    ],
    services: [
      'view_assigned_services',
      'request_service_assignment',
      'set_custom_pricing'
    ],
    bookings: [
      'view_own_bookings',
      'confirm_bookings',
      'cancel_bookings',
      'reschedule_bookings'
    ],
    clients: [
      'view_client_history',
      'add_client_notes'
    ],
    analytics: [
      'view_own_analytics',
      'view_earnings'
    ]
  }

  useEffect(() => {
    // Load master's current permissions
    if (master) {
      // TODO: Load actual permissions
      setPermissions({
        edit_own_profile: true,
        view_own_bookings: true,
        view_assigned_services: true
      })
    }
  }, [master])

  const handleTogglePermission = (permission: string) => {
    setPermissions(prev => ({
      ...prev,
      [permission]: !prev[permission]
    }))
  }

  const handleSave = () => {
    onSave(Object.keys(permissions).filter(key => permissions[key]))
  }

  return (
    <div className="space-y-4">
      {Object.entries(permissionGroups).map(([group, perms]) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base">
              {t(`owner.permissions.groups.${group}`)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {perms.map(permission => (
              <label key={permission} className="flex items-center justify-between cursor-pointer">
                <span className="text-sm">
                  {t(`owner.permissions.${permission}`)}
                </span>
                <Switch
                  checked={permissions[permission] || false}
                  onCheckedChange={() => handleTogglePermission(permission)}
                />
              </label>
            ))}
          </CardContent>
        </Card>
      ))}
      
      <div className="flex justify-end space-x-2">
        <Button variant="outline" onClick={() => setPermissions({})}>
          {t('owner.permissions.revokeAll')}
        </Button>
        <Button onClick={handleSave}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  )
}
