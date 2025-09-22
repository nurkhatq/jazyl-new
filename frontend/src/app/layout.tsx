// frontend/src/app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'
import { I18nProvider } from '@/lib/i18n/provider'

const inter = Inter({ subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'Jazyl - Booking Platform',
  description: 'Multi-tenant booking system for salons, barbershops, and clinics',
}

export default function RootLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: { locale: string }
}) {
  return (
    <html lang={params.locale || 'kk'} suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          <I18nProvider locale={params.locale || 'kk'}>
            {children}
          </I18nProvider>
        </Providers>
      </body>
    </html>
  )
}