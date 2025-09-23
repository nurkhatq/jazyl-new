import React, { useState, useEffect } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { apiClient } from '@/lib/api/client'
import { TenantTheme } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Select, SelectItem } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { 
  PaletteIcon, 
  EyeIcon, 
  SaveIcon,
  UndoIcon,
  RedoIcon
} from 'lucide-react'

export default function ThemeCustomizer() {
  const { t } = useTranslation()
  const [theme, setTheme] = useState<TenantTheme>({
    primaryColor: '#3b82f6',
    secondaryColor: '#64748b',
    accentColor: '#f59e0b',
    backgroundColor: '#ffffff',
    textColor: '#1f2937',
    fontFamily: 'Inter',
    borderRadius: '8px',
    customCss: '',
    layoutTemplate: 'modern',
    headerLayout: 'centered',
    bookingLayout: 'grid',
    showMasterRatings: true,
    showServiceDuration: true,
    showPriceRange: true
  })
  const [isLoading, setIsLoading] = useState(false)
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [history, setHistory] = useState<TenantTheme[]>([theme])
  const [historyIndex, setHistoryIndex] = useState(0)

  useEffect(() => {
    loadTheme()
  }, [])

  const loadTheme = async () => {
    try {
      setIsLoading(true)
      // Mock theme loading
      const savedTheme = await apiClient.getTheme()
      setTheme(savedTheme)
      setHistory([savedTheme])
    } catch (error) {
      console.error('Error loading theme:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const saveTheme = async () => {
    try {
      setIsLoading(true)
      await apiClient.saveTheme(theme)
      // Add to history
      const newHistory = history.slice(0, historyIndex + 1)
      newHistory.push(theme)
      setHistory(newHistory)
      setHistoryIndex(newHistory.length - 1)
    } catch (error) {
      console.error('Error saving theme:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const updateTheme = (updates: Partial<TenantTheme>) => {
    const newTheme = { ...theme, ...updates }
    setTheme(newTheme)
  }

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1)
      setTheme(history[historyIndex - 1])
    }
  }

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1)
      setTheme(history[historyIndex + 1])
    }
  }

  const resetToDefault = () => {
    const defaultTheme: TenantTheme = {
      primaryColor: '#3b82f6',
      secondaryColor: '#64748b',
      accentColor: '#f59e0b',
      backgroundColor: '#ffffff',
      textColor: '#1f2937',
      fontFamily: 'Inter',
      borderRadius: '8px',
      customCss: '',
      layoutTemplate: 'modern',
      headerLayout: 'centered',
      bookingLayout: 'grid',
      showMasterRatings: true,
      showServiceDuration: true,
      showPriceRange: true
    }
    setTheme(defaultTheme)
  }

  const applyPreview = () => {
    if (isPreviewMode) {
      // Apply theme to preview
      document.documentElement.style.setProperty('--primary', theme.primaryColor)
      document.documentElement.style.setProperty('--secondary', theme.secondaryColor)
      document.documentElement.style.setProperty('--accent', theme.accentColor)
      document.documentElement.style.setProperty('--background', theme.backgroundColor)
      document.documentElement.style.setProperty('--foreground', theme.textColor)
      document.documentElement.style.setProperty('--border-radius', theme.borderRadius)
      
      if (theme.customCss) {
        const style = document.getElementById('custom-theme-css') || document.createElement('style')
        style.id = 'custom-theme-css'
        style.textContent = theme.customCss
        document.head.appendChild(style)
      }
    } else {
      // Remove preview styles
      document.documentElement.style.removeProperty('--primary')
      document.documentElement.style.removeProperty('--secondary')
      document.documentElement.style.removeProperty('--accent')
      document.documentElement.style.removeProperty('--background')
      document.documentElement.style.removeProperty('--foreground')
      document.documentElement.style.removeProperty('--border-radius')
      
      const customStyle = document.getElementById('custom-theme-css')
      if (customStyle) {
        customStyle.remove()
      }
    }
  }

  useEffect(() => {
    applyPreview()
  }, [isPreviewMode, theme])

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{t('owner.theme.title')}</h2>
        <div className="flex items-center space-x-2">
          <Switch
            checked={isPreviewMode}
            onCheckedChange={setIsPreviewMode}
          />
          <span className="text-sm">{t('theme.preview_mode')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Theme Settings */}
        <div className="lg:col-span-2 space-y-6">
          {/* Colors */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <PaletteIcon className="w-5 h-5" />
                <span>{t('theme.colors')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.primary_color')}</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={theme.primaryColor}
                      onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                      className="w-12 h-10 rounded border"
                    />
                    <Input
                      value={theme.primaryColor}
                      onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.secondary_color')}</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={theme.secondaryColor}
                      onChange={(e) => updateTheme({ secondaryColor: e.target.value })}
                      className="w-12 h-10 rounded border"
                    />
                    <Input
                      value={theme.secondaryColor}
                      onChange={(e) => updateTheme({ secondaryColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.accent_color')}</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={theme.accentColor}
                      onChange={(e) => updateTheme({ accentColor: e.target.value })}
                      className="w-12 h-10 rounded border"
                    />
                    <Input
                      value={theme.accentColor}
                      onChange={(e) => updateTheme({ accentColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.background_color')}</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={theme.backgroundColor}
                      onChange={(e) => updateTheme({ backgroundColor: e.target.value })}
                      className="w-12 h-10 rounded border"
                    />
                    <Input
                      value={theme.backgroundColor}
                      onChange={(e) => updateTheme({ backgroundColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Typography */}
          <Card>
            <CardHeader>
              <CardTitle>{t('theme.typography')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.font_family')}</label>
                  <Select value={theme.fontFamily} onValueChange={(value) => updateTheme({ fontFamily: value })}>
                    <SelectItem value="Inter">Inter</SelectItem>
                    <SelectItem value="Roboto">Roboto</SelectItem>
                    <SelectItem value="Open Sans">Open Sans</SelectItem>
                    <SelectItem value="Poppins">Poppins</SelectItem>
                    <SelectItem value="Montserrat">Montserrat</SelectItem>
                  </Select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.border_radius')}</label>
                  <Select value={theme.borderRadius} onValueChange={(value) => updateTheme({ borderRadius: value })}>
                    <SelectItem value="0px">None</SelectItem>
                    <SelectItem value="4px">Small</SelectItem>
                    <SelectItem value="8px">Medium</SelectItem>
                    <SelectItem value="12px">Large</SelectItem>
                    <SelectItem value="16px">Extra Large</SelectItem>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Layout */}
          <Card>
            <CardHeader>
              <CardTitle>{t('theme.layout')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.layout_template')}</label>
                  <Select value={theme.layoutTemplate} onValueChange={(value) => updateTheme({ layoutTemplate: value })}>
                    <SelectItem value="modern">Modern</SelectItem>
                    <SelectItem value="classic">Classic</SelectItem>
                    <SelectItem value="minimal">Minimal</SelectItem>
                  </Select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.header_layout')}</label>
                  <Select value={theme.headerLayout} onValueChange={(value) => updateTheme({ headerLayout: value })}>
                    <SelectItem value="centered">Centered</SelectItem>
                    <SelectItem value="left-aligned">Left Aligned</SelectItem>
                    <SelectItem value="right-aligned">Right Aligned</SelectItem>
                  </Select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('theme.booking_layout')}</label>
                  <Select value={theme.bookingLayout} onValueChange={(value) => updateTheme({ bookingLayout: value })}>
                    <SelectItem value="grid">Grid</SelectItem>
                    <SelectItem value="list">List</SelectItem>
                    <SelectItem value="cards">Cards</SelectItem>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Display Options */}
          <Card>
            <CardHeader>
              <CardTitle>{t('theme.display_options')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span>{t('theme.show_master_ratings')}</span>
                <Switch
                  checked={theme.showMasterRatings}
                  onCheckedChange={(checked) => updateTheme({ showMasterRatings: checked })}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <span>{t('theme.show_service_duration')}</span>
                <Switch
                  checked={theme.showServiceDuration}
                  onCheckedChange={(checked) => updateTheme({ showServiceDuration: checked })}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <span>{t('theme.show_price_range')}</span>
                <Switch
                  checked={theme.showPriceRange}
                  onCheckedChange={(checked) => updateTheme({ showPriceRange: checked })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Custom CSS */}
          <Card>
            <CardHeader>
              <CardTitle>{t('theme.custom_css')}</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                value={theme.customCss}
                onChange={(e) => updateTheme({ customCss: e.target.value })}
                placeholder={t('theme.css_placeholder')}
                className="w-full h-32 px-3 py-2 border border-input bg-background rounded-md text-sm font-mono"
              />
            </CardContent>
          </Card>
        </div>

        {/* Preview & Actions */}
        <div className="space-y-6">
          {/* Actions */}
          <Card>
            <CardHeader>
              <CardTitle>{t('theme.actions')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex space-x-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={undo}
                  disabled={historyIndex <= 0}
                >
                  <UndoIcon className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={redo}
                  disabled={historyIndex >= history.length - 1}
                >
                  <RedoIcon className="w-4 h-4" />
                </Button>
              </div>
              
              <Button
                onClick={resetToDefault}
                variant="outline"
                className="w-full"
              >
                {t('theme.reset_to_default')}
              </Button>
              
              <Button
                onClick={saveTheme}
                disabled={isLoading}
                className="w-full"
              >
                <SaveIcon className="w-4 h-4 mr-2" />
                {isLoading ? t('theme.saving') : t('theme.save')}
              </Button>
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <EyeIcon className="w-5 h-5" />
                <span>{t('theme.preview')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="p-3 rounded border" style={{ backgroundColor: theme.backgroundColor }}>
                  <div className="text-sm font-medium" style={{ color: theme.textColor }}>
                    Sample Text
                  </div>
                  <div className="text-xs mt-1" style={{ color: theme.secondaryColor }}>
                    Secondary text
                  </div>
                </div>
                
                <div 
                  className="px-4 py-2 rounded text-white text-sm font-medium text-center"
                  style={{ 
                    backgroundColor: theme.primaryColor,
                    borderRadius: theme.borderRadius
                  }}
                >
                  Primary Button
                </div>
                
                <div 
                  className="px-4 py-2 rounded border text-sm font-medium text-center"
                  style={{ 
                    color: theme.accentColor,
                    borderColor: theme.accentColor,
                    borderRadius: theme.borderRadius
                  }}
                >
                  Accent Button
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
