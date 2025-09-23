'use client'

import React from 'react'

// Mock i18n provider - in a real app, you'd use next-i18next or similar
export function I18nProvider({ 
  children, 
  locale 
}: { 
  children: React.ReactNode
  locale?: string 
}) {
  return <>{children}</>
}
