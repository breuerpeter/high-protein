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
const validProtein = (p: Product) => p.protein > 0 && p.protein <= (p.servings ? 50000 : 100)
const validPack = (p: Product) => validProtein(p) && positive(p.servings ?? p.grams)
const validEnergy = (p: Product) => validProtein(p) && p.kcal > 0 && p.kcal <= (p.servings ? 500000 : 1000)

// The label's decimal representation is authoritative. Keep ratios exact until
// after comparing, subtracting or finding the last winning currency increment.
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
function difference(a: Ratio | null, b: Ratio | null, minimumHundredths = 0) {
  if (!a || !b) return NaN
  const n = cross(a, b)
  const d = a.d * b.d
  // Test the unrounded gap. Exactly one currency increment still counts.
  if (minimumHundredths && (n < 0n ? -n : n) * 100n < BigInt(minimumHundredths) * d) return 0
  return value({ n, d })
}

// Keep both rates as decimal factors. Rounding the pack price here can change who wins.
function priced(p: Product, fx: Exchange, top: number[], bottom: number[]) {
  const rates = quote(p.priceCurrency, fx)
  return validPrice(p.priceCents) && rates
    ? ratio([p.priceCents, rates.to, ...top], [rates.from, ...bottom])
    : null
}
export const packPrice = (p: Product, fx: Exchange) => value(priced(p, fx, [], [100]))
// Express total protein in hundredths of a gram as factors. Never round a serving or a converted weight.
const pack = (p: Product) => (p.servings ? [100, p.servings, p.protein] : [p.grams, p.protein])
const cost = (p: Product, target: number, fx: Exchange) =>
  positive(target) && validPack(p) ? priced(p, fx, [target], pack(p)) : null
const energy = (p: Product, target: number) =>
  positive(target) && validEnergy(p) ? ratio([p.kcal, target], [p.protein]) : null
const mass = (p: Product, target: number) =>
  positive(target) && validProtein(p)
    ? p.servings
      ? positive(p.grams)
        ? ratio([p.grams, target], [p.servings, p.protein])
        : null
      : ratio([100, target], [p.protein])
    : null

export function delta(candidate: Product, reference: Product, target: number, fx = euros) {
  return {
    cost: difference(cost(candidate, target, fx), cost(reference, target, fx), priceStep(fx.currency)),
    calories: difference(energy(candidate, target), energy(reference, target)),
    foodGrams: difference(mass(candidate, target), mass(reference, target)),
  }
}

export function percent(change: number, reference: number) {
  return reference > 0 ? (100 * change) / reference : NaN
}

export function costChangePercent(candidate: Product, reference: Product, fx = euros, targetGrams = 25) {
  const baseline = cost(reference, targetGrams, fx)
  const gap = difference(cost(candidate, targetGrams, fx), baseline, priceStep(fx.currency))
  return percent(gap, value(baseline))
}

export function threshold(candidate: Product, reference: Product, fx = euros, targetGrams = 25) {
  const step = priceStep(fx.currency)
  const parity =
    validPack(candidate) &&
    validPack(reference) &&
    priced(reference, fx, pack(candidate), [...pack(reference), step])
  if (!parity || !positive(targetGrams)) {
    return { max: NaN, match: null, reduction: NaN }
  }
  const { n, d } = parity
  // Save one display increment per target portion. Floor only the final pack amount.
  const portions = ratio(pack(candidate), [100, targetGrams])
  const limit = { n: cross(parity, portions), d: d * portions.d }
  const winning = limit.n > 0n ? limit.n / limit.d : 0n
  const max = Number(winning) * step
  const match = n % d === 0n ? Number(n / d) * step : null
  const offer = priced(candidate, fx, [], [step])
  // An existing foreign price can already win between the last two whole increments.
  const reduction =
    max > 0 && offer ? (cross(offer, limit) <= 0n ? 0 : difference(offer, { n: winning, d: 1n }) * step) : NaN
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
  const packProtein = validPack(p) ? value(ratio(pack(p), [100])) : NaN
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
  targetGrams = 25,
) {
  const items = candidate ? [...products.filter((p) => p.id !== candidate.id), candidate] : products
  const rows = items.map((product) => ({
    product,
    exact: sort === 'cost' ? cost(product, targetGrams, fx) : sort === 'calories' ? energy(product, 1) : null,
    score: sort === 'balanced' ? metrics(product, 1, weights, fx).utility : NaN,
  }))
  // A missing label stays selectable in the UI but earns no rank.
  const comparable = rows.filter((row) => row.exact || Number.isFinite(row.score))

  // Keep the true leader first. Count cheaper rows without chaining near-ties.
  const minimum = sort === 'cost' ? priceStep(fx.currency) : 0
  comparable.sort((a, b) => {
    const order = a.exact && b.exact ? Number(cross(a.exact, b.exact)) : b.score - a.score
    return order || a.product.id.localeCompare(b.product.id, 'en')
  })
  let better = 0
  return comparable.map((row, i) => {
    while (better < i) {
      const prior = comparable[better]
      const tied =
        prior.exact && row.exact
          ? difference(prior.exact, row.exact, minimum) === 0
          : prior.score - row.score <= prior.score * 1e-12
      if (tied) break
      better++
    }
    return { product: row.product, rank: better + 1 }
  })
}

export function moneyGap(change: number, currency: Currency = 'EUR') {
  const amount = Math.abs(change)
  const unit = priceStep(currency) / 100
  return money(amount < unit ? 0 : amount, currency)
}

export function energyGap(kcal: number) {
  const amount = Math.abs(kcal)
  if (!Number.isFinite(amount)) return '—'
  return amount > 0 && amount < 1 ? 'less than 1 kcal' : Math.round(amount) + ' kcal'
}

export function verdict(candidate: Product, reference: Product, target: number, fx = euros) {
  const { cost, calories } = delta(candidate, reference, target, fx)
  const gap = moneyGap(cost, fx.currency)
  const headline = !Number.isFinite(cost)
    ? candidate.priceCents
      ? 'Cost unavailable'
      : 'Enter a price'
    : cost === 0
      ? 'Same cost'
      : gap + (cost < 0 ? ' cheaper' : ' more')
  const direction = calories < 0 ? 'fewer' : 'extra'
  const detail = !Number.isFinite(calories)
    ? ''
    : calories === 0
      ? 'Same calories'
      : Math.abs(calories) < 1
        ? 'less than 1 kcal ' + direction
        : Math.round(Math.abs(calories)) + ' ' + direction + ' kcal'
  const summary =
    cost < 0 && calories > 0
      ? 'Save ' + gap + ' for ' + detail
      : cost > 0 && calories < 0
        ? 'Pay ' + gap + ' more for ' + detail
        : detail
          ? headline + ' · ' + detail
          : headline
  return { cost, headline, detail, summary }
}
