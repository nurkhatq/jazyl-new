module.exports = {
  i18n: {
    defaultLocale: 'kk',
    locales: ['kk', 'ru', 'en'],
  },
  localePath: typeof window === 'undefined' ? require('path').resolve('./public/locales') : '/locales',
  reloadOnPrerender: process.env.NODE_ENV === 'development',
}
