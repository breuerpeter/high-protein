import type { Product, Sort, Weights } from './model'
import { euros, money, priceStep, quote, type Currency, type Exchange } from './money'

export function parsePrice(text: string, currency: Currency = 'EUR'): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match || (match[2] && priceStep(currency) === 100)) return null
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

// Keep both rates as decimal factors. Rounding the pack price here can change who wins.
function priced(p: Product, fx: Exchange, top: number[], bottom: number[]) {
  const rates = quote(p.priceCurrency, fx)
  return validPrice(p.priceCents) && rates
    ? ratio([p.priceCents, rates.to, ...top], [rates.from, ...bottom])
    : null
}
export const packPrice = (p: Product, fx: Exchange) => value(priced(p, fx, [], [100]))
const cost = (p: Product, target: number, fx: Exchange) =>
  positive(target) && validPack(p) ? priced(p, fx, [target], [p.grams, p.protein]) : null
const energy = (p: Product, target: number) =>
  positive(target) && validEnergy(p) ? ratio([p.kcal, target], [p.protein]) : null
const mass = (p: Product, target: number) =>
  positive(target) && validProtein(p) ? ratio([100, target], [p.protein]) : null

export function delta(candidate: Product, reference: Product, target: number, fx = euros) {
  return {
    cost: difference(cost(candidate, target, fx), cost(reference, target, fx)),
    calories: difference(energy(candidate, target), energy(reference, target)),
    foodGrams: difference(mass(candidate, target), mass(reference, target)),
  }
}

export function percent(change: number, reference: number) {
  return reference > 0 ? (100 * change) / reference : NaN
}

export function costChangePercent(candidate: Product, reference: Product, fx = euros) {
  // The target portion cancels out when comparing the two costs per gram.
  const baseline = cost(reference, 1, fx)
  return percent(difference(cost(candidate, 1, fx), baseline), value(baseline))
}

export function threshold(candidate: Product, reference: Product, fx = euros) {
  const step = priceStep(fx.currency)
  const parity =
    validPack(candidate) &&
    validPack(reference) &&
    priced(reference, fx, [candidate.grams, candidate.protein], [reference.grams, reference.protein, step])
  if (!parity) {
    return { max: NaN, match: null, reduction: NaN }
  }
  const { n, d } = parity
  const winning = (n - 1n) / d
  const max = Number(winning) * step
  const match = n % d === 0n ? Number(n / d) * step : null
  const offer = priced(candidate, fx, [], [step])
  // An existing foreign price can already win between the last two whole increments.
  const reduction =
    max > 0 && offer ? (cross(offer, parity) < 0n ? 0 : difference(offer, { n: winning, d: 1n }) * step) : NaN
  return { max, match, reduction }
}

function balanced(x: number, y: number, q: number, w: Weights) {
  const sum = w.price + w.calories + w.quality
  if (!(sum > 0) || [w.price, w.calories, w.quality].some((v) => !(v >= 0 && v <= 100))) return NaN
  // A factor with zero weight contributes 1, even if its input is unavailable.
  return x ** (w.price / sum) * y ** (w.calories / sum) * q ** (w.quality / sum)
}

export function metrics(p: Product, target: number, weights: Weights, fx = euros) {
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
  const x = packProtein / packPrice(p, fx)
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
    cost: value(cost(p, target, fx)),
    calories: value(energy(p, target)),
    foodGrams: value(mass(p, target)),
  }
}

export function relativeScore(candidate: Product, reference: Product, weights: Weights, fx = euros) {
  return 100 * (metrics(candidate, 1, weights, fx).utility / metrics(reference, 1, weights, fx).utility)
}

export function rank(
  products: Product[],
  candidate: Product | null,
  sort: Sort,
  weights: Weights,
  fx = euros,
) {
  const items = candidate ? [...products.filter((p) => p.id !== candidate.id), candidate] : products
  const rows = items.map((product) => ({
    product,
    exact: sort === 'cost' ? cost(product, 1, fx) : sort === 'calories' ? energy(product, 1) : null,
    score: sort === 'balanced' ? metrics(product, 1, weights, fx).utility : NaN,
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

export function moneyGap(change: number, currency: Currency = 'EUR') {
  const amount = Math.abs(change)
  const unit = priceStep(currency) / 100
  return amount > 0 && amount < unit ? 'less than ' + money(unit, currency) : money(amount, currency)
}

export function energyGap(kcal: number) {
  const amount = Math.abs(kcal)
  if (!Number.isFinite(amount)) return '—'
  return amount > 0 && amount < 1 ? 'less than 1 kcal' : Math.round(amount) + ' kcal'
}

export function verdict(candidate: Product, reference: Product, target: number, fx = euros): string {
  const { cost: c, calories: k } = delta(candidate, reference, target, fx)
  const gap = moneyGap(c, fx.currency)
  if (c === 0 && k === 0) return 'Same cost and calories'
  if (Math.abs(c) < priceStep(fx.currency) / 100 && Math.abs(k) < 1) return 'Similar value'
  const costText = c === 0 ? 'Same cost' : gap + (c < 0 ? ' cheaper' : ' more')
  const direction = k < 0 ? 'fewer' : 'extra'
  const kcalText =
    k === 0
      ? 'Same calories'
      : Math.abs(k) < 1
        ? 'less than 1 kcal ' + direction
        : Math.round(Math.abs(k)) + ' ' + direction + ' kcal'
  if (!Number.isFinite(c)) return Number.isFinite(k) ? kcalText : ''
  if (!Number.isFinite(k)) return costText
  if (c < 0 && k > 0) return 'Save ' + gap + ' for ' + kcalText
  if (c > 0 && k < 0) return 'Pay ' + gap + ' more for ' + kcalText
  return costText + ' · ' + kcalText
}
