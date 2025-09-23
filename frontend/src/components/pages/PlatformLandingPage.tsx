import React from 'react'
import { useTranslation } from '@/lib/i18n/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  CheckCircleIcon,
  UsersIcon,
  CalendarIcon,
  PaletteIcon,
  ShieldIcon,
  GlobeIcon,
  StarIcon,
  ArrowRightIcon
} from 'lucide-react'

export default function PlatformLandingPage() {
  const { t } = useTranslation()

  const features = [
    {
      icon: UsersIcon,
      title: t('platform.features.multi_tenant.title'),
      description: t('platform.features.multi_tenant.description'),
      color: 'text-blue-600'
    },
    {
      icon: CalendarIcon,
      title: t('platform.features.booking_system.title'),
      description: t('platform.features.booking_system.description'),
      color: 'text-green-600'
    },
    {
      icon: PaletteIcon,
      title: t('platform.features.customization.title'),
      description: t('platform.features.customization.description'),
      color: 'text-purple-600'
    },
    {
      icon: ShieldIcon,
      title: t('platform.features.security.title'),
      description: t('platform.features.security.description'),
      color: 'text-red-600'
    },
    {
      icon: GlobeIcon,
      title: t('platform.features.multi_language.title'),
      description: t('platform.features.multi_language.description'),
      color: 'text-orange-600'
    },
    {
      icon: StarIcon,
      title: t('platform.features.analytics.title'),
      description: t('platform.features.analytics.description'),
      color: 'text-yellow-600'
    }
  ]

  const benefits = [
    t('platform.benefits.easy_setup'),
    t('platform.benefits.scalable'),
    t('platform.benefits.cost_effective'),
    t('platform.benefits.customizable'),
    t('platform.benefits.multi_language'),
    t('platform.benefits.analytics')
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="text-center max-w-4xl mx-auto">
          <Badge className="mb-6 bg-blue-100 text-blue-800 border-blue-200">
            {t('platform.new_platform')}
          </Badge>
          
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            {t('platform.hero.title')}
          </h1>
          
          <p className="text-xl text-gray-600 mb-8 leading-relaxed">
            {t('platform.hero.description')}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" className="px-8">
              {t('platform.get_started')}
              <ArrowRightIcon className="w-5 h-5 ml-2" />
            </Button>
            <Button size="lg" variant="outline" className="px-8">
              {t('platform.learn_more')}
            </Button>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            {t('platform.features.title')}
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            {t('platform.features.description')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <Card key={index} className="text-center hover:shadow-lg transition-shadow">
                <CardContent className="p-8">
                  <div className={`w-16 h-16 mx-auto mb-6 rounded-full bg-gray-100 flex items-center justify-center`}>
                    <Icon className={`w-8 h-8 ${feature.color}`} />
                  </div>
                  <h3 className="text-xl font-semibold mb-4">{feature.title}</h3>
                  <p className="text-gray-600">{feature.description}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Benefits Section */}
      <div className="bg-white py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              {t('platform.benefits.title')}
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              {t('platform.benefits.description')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <div>
              <ul className="space-y-4">
                {benefits.slice(0, 3).map((benefit, index) => (
                  <li key={index} className="flex items-start space-x-3">
                    <CheckCircleIcon className="w-6 h-6 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <ul className="space-y-4">
                {benefits.slice(3).map((benefit, index) => (
                  <li key={index} className="flex items-start space-x-3">
                    <CheckCircleIcon className="w-6 h-6 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-blue-600 py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            {t('platform.cta.title')}
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            {t('platform.cta.description')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" variant="secondary" className="px-8">
              {t('platform.start_free_trial')}
            </Button>
            <Button size="lg" variant="outline" className="px-8 border-white text-white hover:bg-white hover:text-blue-600">
              {t('platform.contact_sales')}
            </Button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('platform.footer.product')}</h3>
              <ul className="space-y-2 text-gray-300">
                <li><a href="#" className="hover:text-white">{t('platform.footer.features')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.pricing')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.documentation')}</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('platform.footer.company')}</h3>
              <ul className="space-y-2 text-gray-300">
                <li><a href="#" className="hover:text-white">{t('platform.footer.about')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.blog')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.careers')}</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('platform.footer.support')}</h3>
              <ul className="space-y-2 text-gray-300">
                <li><a href="#" className="hover:text-white">{t('platform.footer.help_center')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.contact')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.status')}</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('platform.footer.legal')}</h3>
              <ul className="space-y-2 text-gray-300">
                <li><a href="#" className="hover:text-white">{t('platform.footer.privacy')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.terms')}</a></li>
                <li><a href="#" className="hover:text-white">{t('platform.footer.cookies')}</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
            <p>&copy; 2024 Jazyl Platform. {t('platform.footer.all_rights_reserved')}</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
