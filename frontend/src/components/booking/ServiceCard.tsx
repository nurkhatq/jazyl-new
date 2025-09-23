import React from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Service } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ClockIcon, DollarSignIcon } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface Props {
  service: Service
  onSelect: (service: Service) => void
  isSelected?: boolean
}

export default function ServiceCard({ service, onSelect, isSelected }: Props) {
  const { t, i18n } = useTranslation()

  const getLocalizedText = (text: any, key: keyof typeof text) => {
    return text[key] || text.en || ''
  }

  const serviceName = getLocalizedText(service.name, i18n.language as keyof typeof service.name)
  const serviceDescription = service.description ? 
    getLocalizedText(service.description, i18n.language as keyof typeof service.description) : ''

  return (
    <Card className={`cursor-pointer transition-all hover:shadow-md ${isSelected ? 'ring-2 ring-primary' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">{serviceName}</CardTitle>
            {serviceDescription && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                {serviceDescription}
              </p>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        <div className="flex items-center space-x-4 text-sm">
          <div className="flex items-center space-x-1">
            <DollarSignIcon className="w-4 h-4 text-green-600" />
            <span className="font-medium">{formatCurrency(service.basePrice)}</span>
          </div>
          
          <div className="flex items-center space-x-1">
            <ClockIcon className="w-4 h-4 text-blue-600" />
            <span>{service.baseDuration} {t('service.minutes')}</span>
          </div>
        </div>

        {service.bufferTime > 0 && (
          <div className="text-xs text-muted-foreground">
            {t('service.buffer_time')}: {service.bufferTime} {t('service.minutes')}
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            {service.isActive ? (
              <Badge variant="default">{t('service.active')}</Badge>
            ) : (
              <Badge variant="secondary">{t('service.inactive')}</Badge>
            )}
          </div>
          
          <Button 
            size="sm" 
            onClick={() => onSelect(service)}
            variant={isSelected ? "default" : "outline"}
            disabled={!service.isActive}
          >
            {isSelected ? t('service.selected') : t('service.select')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
