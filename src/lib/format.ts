import { COMMERCE } from '@/core/config/appConfig'

const currencyFormatter = new Intl.NumberFormat(COMMERCE.locale, {
  style: 'currency',
  currency: COMMERCE.currency,
})

export const formatPrice = (amount: number): string => currencyFormatter.format(amount)
