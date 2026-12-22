import type { Product, Sort, Weights } from './model'

export function parsePrice(text: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  const cents = Number(match[1] + (match[2] ?? '').padEnd(2, '0'))
  return validPrice(cents) ? cents : null
}

const validPrice = (value: number) => value > 0 && Number.isSafeInteger(value)
const positive = (value: number) => value > 0 && Number.isFinite(value)
const validProtein = (p: Product) => p.protein > 0 && p.protein <= 100
const validPack = (p: Product) => validProtein(p) && positive(p.grams)
const validEnergy = (p: Product) => validProtein(p) && p.kcal > 0 && p.kcal <= 1000

// The label's decimal representation is authoritative. Keep ratios exact until
// after comparing, subtracting or finding the last winning whole cent.
type Ratio = { n: bigint; d: bigint }

function productOf(factors: number[]): Ratio {
  let n = 1n
  let scale = 0
  for (const factor of factors) {
    const [digits, exponent = '0'] = String(factor).split('e')
    const [whole, fraction = ''] = digits.split('.')
    n *= BigInt(whole + fraction)
    scale += fraction.length - Number(exponent)
  }
  return scale < 0 ? { n: n * 10n ** BigInt(-scale), d: 1n } : { n, d: 10n ** BigInt(scale) }
}

function ratio(top: number[], bottom: number[]): Ratio {
  const a = productOf(top)
  const b = productOf(bottom)
  return { n: a.n * b.d, d: a.d * b.n }
}

const cross = (a: Ratio, b: Ratio) => a.n * b.d - b.n * a.d
const value = (r: Ratio | null) => (r ? Number(r.n) / Number(r.d) : NaN)
const difference = (a: Ratio | null, b: Ratio | null) =>
  a && b ? value({ n: cross(a, b), d: a.d * b.d }) : NaN

// Price in cents and protein per 100 g have cancelling factors of 100.
const cost = (p: Product, target: number) =>
  positive(target) && validPack(p) && validPrice(p.priceCents)
    ? ratio([p.priceCents, target], [p.grams, p.protein])
    : null
const energy = (p: Product, target: number) =>
  positive(target) && validEnergy(p) ? ratio([p.kcal, target], [p.protein]) : null
const mass = (p: Product, target: number) =>
  positive(target) && validProtein(p) ? ratio([100, target], [p.protein]) : null

export function delta(candidate: Product, reference: Product, target: number) {
  return {
    cost: difference(cost(candidate, target), cost(reference, target)),
    calories: difference(energy(candidate, target), energy(reference, target)),
    foodGrams: difference(mass(candidate, target), mass(reference, target)),
  }
}

export function percent(change: number, reference: number) {
  return reference > 0 ? (100 * change) / reference : NaN
}

export function threshold(candidate: Product, reference: Product) {
  if (!validPack(candidate) || !validPack(reference) || !validPrice(reference.priceCents)) {
    return { max: NaN, match: null, reduction: NaN }
  }
  const { n, d } = ratio(
    [reference.priceCents, candidate.grams, candidate.protein],
    [reference.grams, reference.protein],
  )
  const max = Number((n - 1n) / d)
  const match = n % d === 0n ? Number(n / d) : null
  const reduction =
    max > 0 && validPrice(candidate.priceCents) ? Math.max(0, candidate.priceCents - max) : NaN
  return { max, match, reduction }
}

function balanced(x: number, y: number, q: number, w: Weights) {
  const sum = w.price + w.calories + w.quality
  if (!(sum > 0) || [w.price, w.calories, w.quality].some((v) => !(v >= 0 && v <= 100))) return NaN
  // A factor with zero weight contributes 1, even if its input is unavailable.
  return x ** (w.price / sum) * y ** (w.calories / sum) * q ** (w.quality / sum)
}

export function metrics(p: Product, target: number, weights: Weights) {
  const { diaas, diaasConfidence, leucineMgPerG } = p
  const q =
    diaas !== null &&
    diaas > 0 &&
    diaas <= 300 &&
    diaasConfidence !== null &&
    diaasConfidence >= 0 &&
    diaasConfidence <= 100
      ? (diaas / 100) ** (diaasConfidence / 100)
      : 1
  const packProtein = validPack(p) ? value(ratio([p.grams, p.protein], [100])) : NaN
  const x = validPrice(p.priceCents) ? (100 * packProtein) / p.priceCents : NaN
  const y = validEnergy(p) ? (100 * p.protein) / p.kcal : NaN
  const leucineGrams =
    positive(target) && leucineMgPerG !== null && leucineMgPerG >= 0 && leucineMgPerG <= 1000
      ? (target * leucineMgPerG) / 1000
      : NaN
  return {
    packProtein,
    x,
    y,
    q,
    leucineGrams,
    utility: balanced(x, y, q, weights),
    cost: value(cost(p, target)),
    calories: value(energy(p, target)),
    foodGrams: value(mass(p, target)),
  }
}

export function relativeScore(candidate: Product, reference: Product, weights: Weights) {
  return 100 * (metrics(candidate, 1, weights).utility / metrics(reference, 1, weights).utility)
}

export function rank(products: Product[], candidate: Product | null, sort: Sort, weights: Weights) {
  const items = candidate ? [...products.filter((p) => p.id !== candidate.id), candidate] : products
  const rows = items.map((product) => ({
    product,
    exact: sort === 'cost' ? cost(product, 1) : sort === 'calories' ? energy(product, 1) : null,
    score: sort === 'balanced' ? metrics(product, 1, weights).utility : NaN,
  }))
  if (rows.some((row) => !row.exact && !Number.isFinite(row.score))) return []

  // Only floating-point utilities have a tolerance (one part in 10^12).
  // Count strictly better rows rather than grouping a chain of near-equal scores.
  rows.sort((a, b) => (a.exact && b.exact ? Number(cross(a.exact, b.exact)) : b.score - a.score))
  let better = 0
  return rows
    .map((row, i) => {
      while (better < i) {
        const prior = rows[better]
        const tied =
          prior.exact && row.exact
            ? cross(prior.exact, row.exact) === 0n
            : prior.score - row.score <= prior.score * 1e-12
        if (tied) break
        better++
      }
      return { product: row.product, rank: better + 1 }
    })
    .sort((a, b) => a.rank - b.rank || a.product.id.localeCompare(b.product.id, 'en'))
}

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', useGrouping: false })
export const euro = (euros: number) => (Number.isFinite(euros) ? eur.format(euros) : '—')

export function moneyGap(euros: number) {
  const amount = Math.abs(euros)
  return amount > 0 && amount < 0.01 ? 'less than €0.01' : euro(amount)
}

export function energyGap(kcal: number) {
  const amount = Math.abs(kcal)
  if (!Number.isFinite(amount)) return '—'
  return amount > 0 && amount < 1 ? 'less than 1 kcal' : Math.round(amount) + ' kcal'
}

export function verdict(candidate: Product, reference: Product, target: number): string {
  const { cost: c, calories: k } = delta(candidate, reference, target)
  if (c === 0 && k === 0) return 'Same cost and calories'
  if (Math.abs(c) < 0.01 && Math.abs(k) < 1) return 'Similar value'
  const costText = c === 0 ? 'Same cost' : moneyGap(c) + (c < 0 ? ' cheaper' : ' more')
  const direction = k < 0 ? 'fewer' : 'extra'
  const kcalText =
    k === 0
      ? 'Same calories'
      : Math.abs(k) < 1
        ? 'less than 1 kcal ' + direction
        : Math.round(Math.abs(k)) + ' ' + direction + ' kcal'
  if (!Number.isFinite(c)) return Number.isFinite(k) ? kcalText : ''
  if (!Number.isFinite(k)) return costText
  if (c < 0 && k > 0) return 'Save ' + moneyGap(c) + ' for ' + kcalText
  if (c > 0 && k < 0) return 'Pay ' + moneyGap(c) + ' more for ' + kcalText
  return costText + ' · ' + kcalText
}
