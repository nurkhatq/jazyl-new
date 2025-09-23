import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { Service } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Switch } from '@/components/ui/switch'
import { 
  PlusIcon, 
  EditIcon, 
  TrashIcon, 
  ClockIcon,
  DollarSignIcon
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

export default function ServicesManagement() {
  const { t, i18n } = useTranslation()
  const [services, setServices] = useState<Service[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const [newService, setNewService] = useState({
    name: { kk: '', ru: '', en: '' },
    description: { kk: '', ru: '', en: '' },
    basePrice: 0,
    baseDuration: 60,
    bufferTime: 0,
    isActive: true
  })

  useEffect(() => {
    loadServices()
  }, [])

  const loadServices = async () => {
    try {
      setIsLoading(true)
      const data = await apiClient.getServices()
      setServices(data)
    } catch (error) {
      console.error('Error loading services:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateService = async () => {
    try {
      await apiClient.createService(newService)
      await loadServices()
      setIsCreateModalOpen(false)
      setNewService({
        name: { kk: '', ru: '', en: '' },
        description: { kk: '', ru: '', en: '' },
        basePrice: 0,
        baseDuration: 60,
        bufferTime: 0,
        isActive: true
      })
    } catch (error) {
      console.error('Error creating service:', error)
    }
  }

  const handleUpdateService = async () => {
    if (!editingService) return
    
    try {
      await apiClient.updateService(editingService.id, editingService)
      await loadServices()
      setIsEditModalOpen(false)
      setEditingService(null)
    } catch (error) {
      console.error('Error updating service:', error)
    }
  }

  const handleDeleteService = async (serviceId: string) => {
    if (!confirm(t('service.confirm_delete'))) return
    
    try {
      await apiClient.deleteService(serviceId)
      await loadServices()
    } catch (error) {
      console.error('Error deleting service:', error)
    }
  }

  const toggleServiceStatus = async (service: Service) => {
    try {
      const updatedService = { ...service, isActive: !service.isActive }
      await apiClient.updateService(service.id, updatedService)
      await loadServices()
    } catch (error) {
      console.error('Error updating service status:', error)
    }
  }

  const getLocalizedText = (text: any, key: keyof typeof text) => {
    return text[key] || text.en || ''
  }

  const filteredServices = services.filter(service => {
    const serviceName = getLocalizedText(service.name, i18n.language as keyof typeof service.name)
    return serviceName.toLowerCase().includes(searchTerm.toLowerCase())
  })

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.services.title')}</h2>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <PlusIcon className="w-4 h-4 mr-2" />
          {t('service.add_new')}
        </Button>
      </div>

      {/* Search */}
      <div className="max-w-md">
        <Input
          placeholder={t('service.search_placeholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Services Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('service.name')}</TableHead>
                <TableHead>{t('service.price')}</TableHead>
                <TableHead>{t('service.duration')}</TableHead>
                <TableHead>{t('service.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredServices.map((service) => (
                <TableRow key={service.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">
                        {getLocalizedText(service.name, i18n.language as keyof typeof service.name)}
                      </div>
                      {service.description && (
                        <div className="text-sm text-muted-foreground">
                          {getLocalizedText(service.description, i18n.language as keyof typeof service.description)}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <DollarSignIcon className="w-4 h-4" />
                      <span>{formatCurrency(service.basePrice)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <ClockIcon className="w-4 h-4" />
                      <span>{service.baseDuration} {t('service.minutes')}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={service.isActive}
                        onCheckedChange={() => toggleServiceStatus(service)}
                      />
                      <Badge variant={service.isActive ? "default" : "secondary"}>
                        {service.isActive ? t('service.active') : t('service.inactive')}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingService(service)
                          setIsEditModalOpen(true)
                        }}
                      >
                        <EditIcon className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteService(service.id)}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Service Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('service.create_new')}</DialogTitle>
          </DialogHeader>
          <ServiceForm
            service={newService}
            onChange={setNewService}
            onSubmit={handleCreateService}
            onCancel={() => setIsCreateModalOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Service Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('service.edit')}</DialogTitle>
          </DialogHeader>
          {editingService && (
            <ServiceForm
              service={editingService}
              onChange={setEditingService}
              onSubmit={handleUpdateService}
              onCancel={() => setIsEditModalOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface ServiceFormProps {
  service: any
  onChange: (service: any) => void
  onSubmit: () => void
  onCancel: () => void
}

function ServiceForm({ service, onChange, onSubmit, onCancel }: ServiceFormProps) {
  const { t } = useTranslation()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const updateLocalizedField = (field: string, language: string, value: string) => {
    onChange({
      ...service,
      [field]: {
        ...service[field],
        [language]: value
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Service Name */}
      <div className="space-y-2">
        <label className="block text-sm font-medium">{t('service.name')} *</label>
        <div className="grid grid-cols-3 gap-2">
          <Input
            placeholder={t('service.name_kk')}
            value={service.name.kk}
            onChange={(e) => updateLocalizedField('name', 'kk', e.target.value)}
            required
          />
          <Input
            placeholder={t('service.name_ru')}
            value={service.name.ru}
            onChange={(e) => updateLocalizedField('name', 'ru', e.target.value)}
            required
          />
          <Input
            placeholder={t('service.name_en')}
            value={service.name.en}
            onChange={(e) => updateLocalizedField('name', 'en', e.target.value)}
            required
          />
        </div>
      </div>

      {/* Service Description */}
      <div className="space-y-2">
        <label className="block text-sm font-medium">{t('service.description')}</label>
        <div className="grid grid-cols-3 gap-2">
          <Input
            placeholder={t('service.description_kk')}
            value={service.description?.kk || ''}
            onChange={(e) => updateLocalizedField('description', 'kk', e.target.value)}
          />
          <Input
            placeholder={t('service.description_ru')}
            value={service.description?.ru || ''}
            onChange={(e) => updateLocalizedField('description', 'ru', e.target.value)}
          />
          <Input
            placeholder={t('service.description_en')}
            value={service.description?.en || ''}
            onChange={(e) => updateLocalizedField('description', 'en', e.target.value)}
          />
        </div>
      </div>

      {/* Price and Duration */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">{t('service.price')} *</label>
          <Input
            type="number"
            value={service.basePrice}
            onChange={(e) => onChange({ ...service, basePrice: Number(e.target.value) })}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t('service.duration')} *</label>
          <Input
            type="number"
            value={service.baseDuration}
            onChange={(e) => onChange({ ...service, baseDuration: Number(e.target.value) })}
            required
          />
        </div>
      </div>

      {/* Buffer Time */}
      <div>
        <label className="block text-sm font-medium mb-1">{t('service.buffer_time')}</label>
        <Input
          type="number"
          value={service.bufferTime}
          onChange={(e) => onChange({ ...service, bufferTime: Number(e.target.value) })}
        />
      </div>

      {/* Active Status */}
      <div className="flex items-center space-x-2">
        <Switch
          checked={service.isActive}
          onCheckedChange={(checked) => onChange({ ...service, isActive: checked })}
        />
        <label className="text-sm font-medium">{t('service.active')}</label>
      </div>

      {/* Form Actions */}
      <div className="flex space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
          {t('common.cancel')}
        </Button>
        <Button type="submit" className="flex-1">
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
