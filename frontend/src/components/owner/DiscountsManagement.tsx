import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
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
  PercentIcon,
  CalendarIcon,
  UsersIcon
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface Discount {
  id: string
  name: string
  description?: string
  type: 'percentage' | 'fixed'
  value: number
  minOrderAmount?: number
  maxDiscountAmount?: number
  usageLimit?: number
  usedCount: number
  validFrom: string
  validUntil: string
  isActive: boolean
  applicableServices?: string[]
  applicableMasters?: string[]
}

export default function DiscountsManagement() {
  const { t } = useTranslation()
  const [discounts, setDiscounts] = useState<Discount[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingDiscount, setEditingDiscount] = useState<Discount | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const [newDiscount, setNewDiscount] = useState<Partial<Discount>>({
    name: '',
    description: '',
    type: 'percentage',
    value: 0,
    minOrderAmount: 0,
    maxDiscountAmount: 0,
    usageLimit: 0,
    validFrom: '',
    validUntil: '',
    isActive: true,
    applicableServices: [],
    applicableMasters: []
  })

  useEffect(() => {
    loadDiscounts()
  }, [])

  const loadDiscounts = async () => {
    try {
      setIsLoading(true)
      // Mock data for now
      const mockDiscounts: Discount[] = [
        {
          id: '1',
          name: 'First Time Customer',
          description: '10% off for first-time customers',
          type: 'percentage',
          value: 10,
          minOrderAmount: 5000,
          maxDiscountAmount: 2000,
          usageLimit: 100,
          usedCount: 25,
          validFrom: '2024-01-01',
          validUntil: '2024-12-31',
          isActive: true,
          applicableServices: [],
          applicableMasters: []
        },
        {
          id: '2',
          name: 'Fixed Amount Off',
          description: '1000 KZT off orders over 10000 KZT',
          type: 'fixed',
          value: 1000,
          minOrderAmount: 10000,
          usageLimit: 50,
          usedCount: 12,
          validFrom: '2024-01-01',
          validUntil: '2024-06-30',
          isActive: true,
          applicableServices: [],
          applicableMasters: []
        }
      ]
      setDiscounts(mockDiscounts)
    } catch (error) {
      console.error('Error loading discounts:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateDiscount = async () => {
    try {
      // Mock create
      const newId = Math.random().toString(36).substr(2, 9)
      const discount = { ...newDiscount, id: newId, usedCount: 0 } as Discount
      setDiscounts(prev => [...prev, discount])
      setIsCreateModalOpen(false)
      setNewDiscount({
        name: '',
        description: '',
        type: 'percentage',
        value: 0,
        minOrderAmount: 0,
        maxDiscountAmount: 0,
        usageLimit: 0,
        validFrom: '',
        validUntil: '',
        isActive: true,
        applicableServices: [],
        applicableMasters: []
      })
    } catch (error) {
      console.error('Error creating discount:', error)
    }
  }

  const handleUpdateDiscount = async () => {
    if (!editingDiscount) return
    
    try {
      setDiscounts(prev => prev.map(d => d.id === editingDiscount.id ? editingDiscount : d))
      setIsEditModalOpen(false)
      setEditingDiscount(null)
    } catch (error) {
      console.error('Error updating discount:', error)
    }
  }

  const handleDeleteDiscount = async (discountId: string) => {
    if (!confirm(t('discount.confirm_delete'))) return
    
    try {
      setDiscounts(prev => prev.filter(d => d.id !== discountId))
    } catch (error) {
      console.error('Error deleting discount:', error)
    }
  }

  const toggleDiscountStatus = async (discount: Discount) => {
    try {
      setDiscounts(prev => prev.map(d => 
        d.id === discount.id ? { ...d, isActive: !d.isActive } : d
      ))
    } catch (error) {
      console.error('Error updating discount status:', error)
    }
  }

  const getUsagePercentage = (discount: Discount) => {
    if (!discount.usageLimit) return 0
    return Math.round((discount.usedCount / discount.usageLimit) * 100)
  }

  const isExpired = (validUntil: string) => {
    return new Date(validUntil) < new Date()
  }

  const filteredDiscounts = discounts.filter(discount =>
    discount.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.discounts.title')}</h2>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <PlusIcon className="w-4 h-4 mr-2" />
          {t('discount.add_new')}
        </Button>
      </div>

      {/* Search */}
      <div className="max-w-md">
        <Input
          placeholder={t('discount.search_placeholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Discounts Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('discount.name')}</TableHead>
                <TableHead>{t('discount.type')}</TableHead>
                <TableHead>{t('discount.value')}</TableHead>
                <TableHead>{t('discount.usage')}</TableHead>
                <TableHead>{t('discount.validity')}</TableHead>
                <TableHead>{t('discount.status')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDiscounts.map((discount) => (
                <TableRow key={discount.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{discount.name}</div>
                      {discount.description && (
                        <div className="text-sm text-muted-foreground">{discount.description}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={discount.type === 'percentage' ? 'default' : 'secondary'}>
                      {discount.type === 'percentage' ? t('discount.percentage') : t('discount.fixed')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      {discount.type === 'percentage' ? (
                        <>
                          <PercentIcon className="w-4 h-4" />
                          <span>{discount.value}%</span>
                        </>
                      ) : (
                        <span>{formatCurrency(discount.value)}</span>
                      )}
                    </div>
                    {discount.minOrderAmount && (
                      <div className="text-xs text-muted-foreground">
                        {t('discount.min_order')}: {formatCurrency(discount.minOrderAmount)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <UsersIcon className="w-4 h-4" />
                      <span>{discount.usedCount}</span>
                      {discount.usageLimit && (
                        <>
                          <span>/</span>
                          <span>{discount.usageLimit}</span>
                        </>
                      )}
                    </div>
                    {discount.usageLimit && (
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                        <div 
                          className="bg-primary h-2 rounded-full" 
                          style={{ width: `${getUsagePercentage(discount)}%` }}
                        />
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <CalendarIcon className="w-4 h-4" />
                      <span className="text-sm">{new Date(discount.validUntil).toLocaleDateString()}</span>
                    </div>
                    {isExpired(discount.validUntil) && (
                      <Badge variant="destructive" className="mt-1">
                        {t('discount.expired')}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={discount.isActive}
                        onCheckedChange={() => toggleDiscountStatus(discount)}
                      />
                      <Badge variant={discount.isActive ? "default" : "secondary"}>
                        {discount.isActive ? t('discount.active') : t('discount.inactive')}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingDiscount(discount)
                          setIsEditModalOpen(true)
                        }}
                      >
                        <EditIcon className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteDiscount(discount.id)}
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

      {/* Create Discount Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('discount.create_new')}</DialogTitle>
          </DialogHeader>
          <DiscountForm
            discount={newDiscount}
            onChange={setNewDiscount}
            onSubmit={handleCreateDiscount}
            onCancel={() => setIsCreateModalOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Discount Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('discount.edit')}</DialogTitle>
          </DialogHeader>
          {editingDiscount && (
            <DiscountForm
              discount={editingDiscount}
              onChange={(discount) => setEditingDiscount(discount as Discount)}
              onSubmit={handleUpdateDiscount}
              onCancel={() => setIsEditModalOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface DiscountFormProps {
  discount: Partial<Discount>
  onChange: (discount: Partial<Discount>) => void
  onSubmit: () => void
  onCancel: () => void
}

function DiscountForm({ discount, onChange, onSubmit, onCancel }: DiscountFormProps) {
  const { t } = useTranslation()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Basic Info */}
      <div className="space-y-2">
        <label className="block text-sm font-medium">{t('discount.name')} *</label>
        <Input
          value={discount.name || ''}
          onChange={(e) => onChange({ ...discount, name: e.target.value })}
          required
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">{t('discount.description')}</label>
        <Input
          value={discount.description || ''}
          onChange={(e) => onChange({ ...discount, description: e.target.value })}
        />
      </div>

      {/* Type and Value */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.type')} *</label>
          <select
            value={discount.type || 'percentage'}
            onChange={(e) => onChange({ ...discount, type: e.target.value as 'percentage' | 'fixed' })}
            className="w-full px-3 py-2 border border-input bg-background rounded-md text-sm"
            required
          >
            <option value="percentage">{t('discount.percentage')}</option>
            <option value="fixed">{t('discount.fixed')}</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.value')} *</label>
          <Input
            type="number"
            value={discount.value || 0}
            onChange={(e) => onChange({ ...discount, value: Number(e.target.value) })}
            required
          />
        </div>
      </div>

      {/* Conditions */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.min_order_amount')}</label>
          <Input
            type="number"
            value={discount.minOrderAmount || 0}
            onChange={(e) => onChange({ ...discount, minOrderAmount: Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.max_discount_amount')}</label>
          <Input
            type="number"
            value={discount.maxDiscountAmount || 0}
            onChange={(e) => onChange({ ...discount, maxDiscountAmount: Number(e.target.value) })}
          />
        </div>
      </div>

      {/* Usage Limit */}
      <div>
        <label className="block text-sm font-medium mb-1">{t('discount.usage_limit')}</label>
        <Input
          type="number"
          value={discount.usageLimit || 0}
          onChange={(e) => onChange({ ...discount, usageLimit: Number(e.target.value) })}
          placeholder={t('discount.unlimited_placeholder')}
        />
      </div>

      {/* Validity Period */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.valid_from')} *</label>
          <Input
            type="date"
            value={discount.validFrom || ''}
            onChange={(e) => onChange({ ...discount, validFrom: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t('discount.valid_until')} *</label>
          <Input
            type="date"
            value={discount.validUntil || ''}
            onChange={(e) => onChange({ ...discount, validUntil: e.target.value })}
            required
          />
        </div>
      </div>

      {/* Active Status */}
      <div className="flex items-center space-x-2">
        <Switch
          checked={discount.isActive || false}
          onCheckedChange={(checked) => onChange({ ...discount, isActive: checked })}
        />
        <label className="text-sm font-medium">{t('discount.active')}</label>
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
