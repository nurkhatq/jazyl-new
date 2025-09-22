// frontend/src/components/pages/OwnerDashboard.tsx
'use client'

import React, { useState } from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import MastersManagement from '@/components/owner/MastersManagement'
import ServicesManagement from '@/components/owner/ServicesManagement'
import BookingsOverview from '@/components/owner/BookingsOverview'
import DiscountsManagement from '@/components/owner/DiscountsManagement'
import ThemeCustomizer from '@/components/owner/ThemeCustomizer'
import Analytics from '@/components/owner/Analytics'
import PermissionRequests from '@/components/owner/PermissionRequests'
import ClientsDatabase from '@/components/owner/ClientsDatabase'

export default function OwnerDashboard() {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState('masters')

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          {t('owner.dashboard.title')}
        </h1>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="grid grid-cols-4 lg:grid-cols-8 gap-2">
            <TabsTrigger value="masters">{t('owner.tabs.masters')}</TabsTrigger>
            <TabsTrigger value="services">{t('owner.tabs.services')}</TabsTrigger>
            <TabsTrigger value="bookings">{t('owner.tabs.bookings')}</TabsTrigger>
            <TabsTrigger value="permissions">{t('owner.tabs.permissions')}</TabsTrigger>
            <TabsTrigger value="discounts">{t('owner.tabs.discounts')}</TabsTrigger>
            <TabsTrigger value="clients">{t('owner.tabs.clients')}</TabsTrigger>
            <TabsTrigger value="analytics">{t('owner.tabs.analytics')}</TabsTrigger>
            <TabsTrigger value="theme">{t('owner.tabs.theme')}</TabsTrigger>
          </TabsList>

          <TabsContent value="masters">
            <MastersManagement />
          </TabsContent>

          <TabsContent value="services">
            <ServicesManagement />
          </TabsContent>

          <TabsContent value="bookings">
            <BookingsOverview />
          </TabsContent>

          <TabsContent value="permissions">
            <PermissionRequests />
          </TabsContent>

          <TabsContent value="discounts">
            <DiscountsManagement />
          </TabsContent>

          <TabsContent value="clients">
            <ClientsDatabase />
          </TabsContent>

          <TabsContent value="analytics">
            <Analytics />
          </TabsContent>

          <TabsContent value="theme">
            <ThemeCustomizer />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}