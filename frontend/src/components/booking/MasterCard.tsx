import React from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Master } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StarIcon, MapPinIcon, ClockIcon } from 'lucide-react'

interface Props {
  master: Master
  onSelect: (master: Master) => void
  isSelected?: boolean
}

export default function MasterCard({ master, onSelect, isSelected }: Props) {
  const { t } = useTranslation()

  return (
    <Card className={`cursor-pointer transition-all hover:shadow-md ${isSelected ? 'ring-2 ring-primary' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-lg font-semibold text-primary">
                {master.displayName.charAt(0)}
              </span>
            </div>
            <div>
              <CardTitle className="text-lg">{master.displayName}</CardTitle>
              <p className="text-sm text-muted-foreground">{master.specialization}</p>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            <StarIcon className="w-4 h-4 fill-yellow-400 text-yellow-400" />
            <span className="text-sm font-medium">{master.rating.toFixed(1)}</span>
            <span className="text-xs text-muted-foreground">({master.totalReviews})</span>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        {master.bio && (
          <p className="text-sm text-muted-foreground line-clamp-2">{master.bio}</p>
        )}
        
        <div className="flex items-center space-x-4 text-sm text-muted-foreground">
          {master.yearsExperience && (
            <div className="flex items-center space-x-1">
              <ClockIcon className="w-4 h-4" />
              <span>{master.yearsExperience} {t('master.years_experience')}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex space-x-2">
            {master.isActive && (
              <Badge variant="default">{t('master.active')}</Badge>
            )}
            {master.isVisible && (
              <Badge variant="secondary">{t('master.visible')}</Badge>
            )}
          </div>
          
          <Button 
            size="sm" 
            onClick={() => onSelect(master)}
            variant={isSelected ? "default" : "outline"}
          >
            {isSelected ? t('master.selected') : t('master.select')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
