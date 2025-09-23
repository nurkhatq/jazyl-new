import React from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Button } from '@/components/ui/button'
import { Select, SelectItem } from '@/components/ui/select'
import { GlobeIcon } from 'lucide-react'

interface LanguageSelectorProps {
  className?: string
}

export default function LanguageSelector({ className }: LanguageSelectorProps) {
  const { i18n } = useTranslation()

  const languages = [
    { code: 'kk', name: 'Қазақша', flag: '🇰🇿' },
    { code: 'ru', name: 'Русский', flag: '🇷🇺' },
    { code: 'en', name: 'English', flag: '🇺🇸' }
  ]

  const handleLanguageChange = (languageCode: string) => {
    i18n.changeLanguage(languageCode)
  }

  const currentLanguage = languages.find(lang => lang.code === i18n.language) || languages[0]

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <GlobeIcon className="w-4 h-4" />
      <Select value={i18n.language} onValueChange={handleLanguageChange}>
        {languages.map((language) => (
          <SelectItem key={language.code} value={language.code}>
            <div className="flex items-center space-x-2">
              <span>{language.flag}</span>
              <span>{language.name}</span>
            </div>
          </SelectItem>
        ))}
      </Select>
    </div>
  )
}
