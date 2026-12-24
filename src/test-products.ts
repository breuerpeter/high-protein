// Historical labels for regression tests only. Never import from the app.
import { blank, type Product } from './model'
import catalog from '../e2e/fixtures/catalog.json'
export const starters: Product[] = catalog.products.map(({ leucineOverride, ...p }) => {
  const { basis, diaas, diaasConfidence, leucineMgPerG, leucineConfidence } = catalog.categories[p.category]
  return {
    ...blank(),
    ...p,
    starterId: p.id,
    basis,
    diaas,
    diaasConfidence,
    leucineMgPerG: leucineOverride ?? leucineMgPerG,
    leucineConfidence: leucineOverride === null ? leucineConfidence : 100,
    origins: {
      label: 'Starter',
      diaas: 'Category estimate',
      leucineMgPerG: leucineOverride === null ? 'Category estimate' : 'Starter override',
    },
  }
})
