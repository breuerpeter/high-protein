import { ArrowDownUp, Check, ChevronDown, ChevronRight, Info, Star, Tags } from 'lucide-react'
import { useState } from 'react'
import { type Data, type Product, type Sort, nutrients } from './model'
import {
  delta,
  energyGap,
  packPrice,
  metrics,
  moneyGap,
  percent,
  rank,
  relativeScore,
  threshold,
  verdict,
} from './math'
import { money, priceStep, priceText, symbol } from './money'
import { useExchange } from './exchange'
import {
  catName,
  packLabel,
  day,
  decimal,
  isOffProduct,
  metric,
  preferred,
  Preferred,
  Sheet,
  SortPicker,
} from './ui'

function Limit({ p, refItem: r, detail = false }: { p: Product; refItem: Product; detail?: boolean }) {
  const fx = useExchange()
  const { max, match, reduction } = threshold(p, r, fx)
  if (!Number.isFinite(max)) return null
  return (
    <div className="limit">
      {detail && match !== null && <>Matches at {money(match / 100, fx.currency)}. </>}
      {max > 0 ? (
        <>
          Cheaper at <b>{money(max / 100, fx.currency)} or less</b> per {p.grams} g pack.
        </>
      ) : (
        'No positive pack price wins.'
      )}
      {Number.isFinite(reduction) && (
        <small>
          {reduction === 0 ? (
            <>
              <Check size={14} /> Already cheaper
            </>
          ) : reduction < priceStep(fx.currency) ? (
            'Reduce by ' + moneyGap(reduction / 100, fx.currency) + ' to beat it.'
          ) : (
            money(reduction / 100, fx.currency) + ' less to beat it.'
          )}
        </small>
      )}
    </div>
  )
}
function CompareTable({ p, r, data }: { p: Product; r: Product; data: Data }) {
  const { targetGrams: t, weights: w } = data.settings
  const fx = useExchange()
  const a = metrics(p, t, w, fx),
    b = metrics(r, t, w, fx),
    d = delta(p, r, t, fx)
  const gap = (x: number, y: number, format: (v: number) => string) => {
    if (!Number.isFinite(x)) return '—'
    return (x === 0 ? '' : x > 0 ? '+' : '−') + format(x) + ' (' + decimal(percent(x, y)) + '%)'
  }
  return (
    <div className="table">
      <small>
        Compared with {r.name} · {day(r.priceConfirmedAt)}
      </small>
      <table>
        <thead>
          <tr>
            <th>Per {t} g protein</th>
            <th>Offer</th>
            <th>Reference</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Pack</th>
            <td>{p.grams || '—'} g</td>
            <td>{r.grams} g</td>
          </tr>
          <tr>
            <th>Pack price</th>
            <td>{packLabel(p, fx)}</td>
            <td>{packLabel(r, fx)}</td>
          </tr>
          <tr>
            <th>Cost</th>
            <td>{money(a.cost, fx.currency)}</td>
            <td>{money(b.cost, fx.currency)}</td>
          </tr>
          <tr>
            <th>Difference</th>
            <td colSpan={2}>{gap(d.cost, b.cost, (n) => moneyGap(n, fx.currency))}</td>
          </tr>
          <tr>
            <th>kcal</th>
            <td>{decimal(a.calories, 0)}</td>
            <td>{decimal(b.calories, 0)}</td>
          </tr>
          <tr>
            <th>Difference</th>
            <td colSpan={2}>{gap(d.calories, b.calories, energyGap)}</td>
          </tr>
          <tr>
            <th>Food</th>
            <td>
              {decimal(a.foodGrams, 0)} g {p.basis}
            </td>
            <td>
              {decimal(b.foodGrams, 0)} g {r.basis}
            </td>
          </tr>
          <tr>
            <th>Difference</th>
            <td colSpan={2}>
              {gap(d.foodGrams, b.foodGrams, (x) =>
                Math.abs(x) < 1 && x !== 0 ? 'less than 1 g' : decimal(Math.abs(x), 0) + ' g',
              )}
            </td>
          </tr>
          <tr>
            <th>Adjusted DIAAS</th>
            <td>{adjusted(p, a.q)}</td>
            <td>{adjusted(r, b.q)}</td>
          </tr>
          <tr>
            <th>Balanced index</th>
            <td>{decimal(relativeScore(p, r, w, fx))}</td>
            <td>100.0</td>
          </tr>
        </tbody>
      </table>
      <small>A preference index with {r.name} at 100. Higher values fit your weights better.</small>
    </div>
  )
}
const adjusted = (p: Product, q: number) =>
  p.diaas === null || p.diaasConfidence === null ? 'Unknown' : decimal(q * 100)
export const labels = {
  salt: 'Salt',
  fiber: 'Fiber',
  fat: 'Fat',
  saturatedFat: 'Saturated fat',
  carbohydrate: 'Carbohydrate',
  sugars: 'Sugars',
  diaas: 'DIAAS',
  diaasConfidence: 'DIAAS confidence (%)',
  leucineMgPerG: 'Leucine (mg/g protein)',
  leucineConfidence: 'Leucine confidence (%)',
}
function Facts({ p, data }: { p: Product; data: Data }) {
  const { targetGrams: t, weights } = data.settings
  const fx = useExchange()
  const m = metrics(p, t, weights, fx)
  const [expanded, setExpanded] = useState<string>()
  const help: Record<string, string> = {
    DIAAS:
      'DIAAS estimates protein quality. ' +
      (p.origins.diaas === 'Edited'
        ? 'You edited this value.'
        : 'Category estimates come from the starter catalog. Edit yours under More label fields.'),
    'DIAAS confidence':
      'Lower confidence pulls the score toward 100. At 100% the full DIAAS counts. At 0% it has no effect.',
    'Adjusted DIAAS':
      'Balanced uses this score for quality. If DIAAS or its confidence is missing, quality is neutral (100).',
    Leucine:
      (p.origins.leucineMgPerG === 'Starter override'
        ? 'This estimate comes from the product label.'
        : p.origins.leucineMgPerG === 'Edited'
          ? 'You edited this value.'
          : 'Category estimates come from the starter catalog.') + ' Leucine does not affect rankings.',
    'Leucine confidence': 'This records how reliable the estimate seems. It does not change the amount.',
  }
  const facts: [string, string | number][] = [
    ['Protein per pack', decimal(m.packProtein) + ' g'],
    [
      'Protein per ' + (fx.currency === 'EUR' ? 'euro' : fx.currency),
      Number.isFinite(m.x) ? decimal(m.x, m.x < 1 ? 4 : 1) + ' g' : '—',
    ],
    ['Protein per 100 kcal', decimal(m.y) + ' g'],
    ['DIAAS', p.diaas ?? 'Unknown'],
    ['DIAAS confidence', p.diaasConfidence === null ? 'Unknown' : p.diaasConfidence + '%'],
    ['Adjusted DIAAS', adjusted(p, m.q)],
    ['Leucine', p.leucineMgPerG === null ? 'Unknown' : p.leucineMgPerG + ' mg/g protein'],
    ['Leucine confidence', p.leucineConfidence === null ? 'Unknown' : p.leucineConfidence + '%'],
    [
      'Leucine per ' + t + ' g protein',
      Number.isFinite(m.leucineGrams) ? decimal(m.leucineGrams, 2) + ' g' : 'Unknown',
    ],
    ...nutrients.map((k): [string, string] => [
      labels[k] + ' per 100 g',
      p[k] === null ? 'Unknown' : p[k] + ' g',
    ]),
    ['Barcode', p.barcode || 'Unknown'],
    ['Retailer', p.retailer || 'Unknown'],
    ['Notes', p.notes || '—'],
  ]
  return (
    <details className="detail">
      <summary>
        Nutrition &amp; sources
        <ChevronDown />
      </summary>
      <dl>
        {facts.map(([key, v]) => (
          <div key={key}>
            <dt>
              {help[key] ? (
                <button
                  aria-label={'About ' + key}
                  aria-expanded={expanded === key}
                  onClick={() => setExpanded(expanded === key ? undefined : key)}
                >
                  {key}
                  <Info size={15} aria-hidden="true" />
                </button>
              ) : (
                key
              )}
            </dt>
            <dd>
              {v}
              {key === 'Protein per 100 kcal' && p.origins.kcal === 'Open Food Facts · converted from kJ' && (
                <small>Energy converted from kJ</small>
              )}
            </dd>
            {expanded === key && <dd className="fact-help">{help[key]}</dd>}
          </div>
        ))}
      </dl>
      {p.importedAt && <p>Imported {day(p.importedAt)}</p>}
      {p.url && /^https:\/\//i.test(p.url) && !(p.importedAt && isOffProduct(p.url)) && (
        <a target="_blank" rel="noreferrer" href={p.url}>
          Product source ↗
        </a>
      )}
    </details>
  )
}
type Props = {
  p: Product
  data: Data
  peer?: string
  setPeer: (id?: string) => void
  sortBy: (s: Sort) => void
  add?: () => void
  make?: (p: Product) => void
}
export default function Results({ p, data, peer, setPeer, sortBy, add, make }: Props) {
  const [picking, setPicking] = useState(false)
  const { settings: s, products } = data
  const { weights: w, targetGrams: t, sort } = s
  const category = products.filter((o) => o.category === p.category)
  const favorite = category.find((o) => preferred(data, o))
  const own = category.find((o) => o.id === p.id)
  const picked = products.find((o) => o.id === peer)
  const ref = picked ?? favorite ?? own
  const fx = useExchange()
  const m = metrics(p, t, w, fx)
  const byCost = rank(
    products.filter((o) => Number.isFinite(packPrice(o, fx))),
    null,
    'cost',
    w,
    fx,
  ).map((x) => x.product)
  const references = [
    ...new Set(
      [
        favorite && byCost.includes(favorite) ? favorite : undefined,
        byCost.find((o) => o.category === p.category),
        ...byCost,
      ].filter((r): r is Product => !!r),
    ),
  ]
  const leader = { cost: 'Cheapest', calories: 'Fewest calories', balanced: 'Highest balanced score' }[sort]
  const cat = catName(data, p.category)
  function scope(list: Product[], all = false) {
    const rows = rank(list, p, sort, w, fx)
    if (!list.some((o) => o.id !== p.id))
      return (
        <div className="no-rank">
          {all ? 'No other saved products yet' : 'No other saved products in this category'}
        </div>
      )
    if (!rows.length) return null
    const first = rows[0].product
    return (
      <details className="ranking">
        <summary>
          <span className="grow">{all ? 'All my products' : cat}</span>
          <b>
            {rows.find((r) => r.product.id === p.id)?.rank} of {rows.length}
          </b>
          <ChevronDown size={18} />
        </summary>
        <small>
          {leader} · {first.id === p.id ? 'This offer' : first.name}
        </small>
        {rows.map(({ product: r, rank: n }) => {
          const change = delta(r, first, t, fx)
          const gap =
            n === 1
              ? 'Leader'
              : sort === 'cost'
                ? '+' + moneyGap(change.cost, fx.currency)
                : sort === 'calories'
                  ? '+' + energyGap(change.calories)
                  : decimal(relativeScore(r, first, w, fx) - 100) + '%'
          return (
            <button
              key={r.id}
              disabled={p.id === r.id}
              className={'item ' + (p.id === r.id ? 'current' : '')}
              onClick={() => {
                setPeer(r.id)
                document.querySelector('.comparison')?.scrollIntoView({ block: 'center' })
              }}
            >
              <b>{n}</b>
              <span className="grow">
                {r.id === p.id ? 'This offer' : r.name} <Preferred active={preferred(data, r)} />
                <small>
                  {catName(data, r.category)} · {r.grams} g {r.basis}
                </small>
              </span>
              <span className="amount">
                {metric(r, s, fx)}
                <small>{gap}</small>
              </span>
            </button>
          )
        })}
      </details>
    )
  }
  const best = rank(products, p, sort, w, fx)[0]?.product
  const showCode = symbol(fx.currency) === fx.currency
  return (
    <>
      <div className="metrics" aria-live="polite">
        <div>
          <small>{showCode ? 'Cost · ' + fx.currency : 'Cost'}</small>
          <strong>{showCode ? priceText(m.cost, fx.currency) : money(m.cost, fx.currency)}</strong>
        </div>
        <div>
          <small>Calories</small>
          <strong>
            {decimal(m.calories, 0)} <span>kcal</span>
          </strong>
        </div>
        <div>
          <small>Food · {p.basis}</small>
          <strong>
            {decimal(m.foodGrams, 0)} <span>g</span>
          </strong>
        </div>
      </div>
      <div className="comparison">
        {ref && (
          <>
            <details className="direct">
              <summary>
                <span className="overline">
                  <Star size={15} />
                  {picked ? 'Selected product' : favorite ? 'Preferred ' + cat : 'Saved price'}
                  <ChevronDown size={17} />
                </span>
                <b>{ref.name}</b>
                <strong aria-live="polite">{verdict(p, ref, t, fx)}</strong>
                {sort === 'balanced' && Number.isFinite(relativeScore(p, ref, w, fx)) && (
                  <small>
                    Balanced index {decimal(relativeScore(p, ref, w, fx))} · {ref.name} = 100
                  </small>
                )}
              </summary>
              <CompareTable p={p} r={ref} data={data} />
            </details>
            {Number.isFinite(m.packProtein) && <Limit p={p} refItem={ref} detail />}
            {picked && (
              <button className="link" onClick={() => setPeer()}>
                {favorite ? 'Back to preferred' : 'Clear selection'}
              </button>
            )}
          </>
        )}
        {!favorite && !picked && (
          <>
            {category.length && make ? (
              <button className="link" onClick={() => setPicking(true)}>
                <Star size={17} /> Choose preferred
              </button>
            ) : (
              add && (
                <button className="link" onClick={add}>
                  <Star size={17} /> Add your usual product <ChevronRight size={16} />
                </button>
              )
            )}
          </>
        )}
      </div>
      {picking && (
        <Sheet title="Choose preferred" close={() => setPicking(false)}>
          {category.map((o) => (
            <button
              className="item"
              key={o.id}
              onClick={() => {
                make?.(o)
                setPicking(false)
              }}
            >
              {o.name} · {o.grams} g
            </button>
          ))}
        </Sheet>
      )}
      <section className="rankings">
        <div className="line">
          <h2>
            <ArrowDownUp size={17} /> Rankings
          </h2>
          <SortPicker label="Rank by" sort={sort} change={sortBy} />
        </div>
        <small>
          {!best && products.some((r) => r.id !== p.id)
            ? (p.priceCents && !Number.isFinite(packPrice(p, fx))) ||
              products.some((o) => !Number.isFinite(packPrice(o, fx)))
              ? 'Rates needed for the full ranking.'
              : 'Complete the offer to see ranks.'
            : 'Including this offer · per ' + t + ' g protein'}
        </small>
        {scope(category)}
        {scope(products, true)}
        {best && products.some((r) => r.id !== p.id) && (
          <small className="leader">
            {leader} overall · {best.id === p.id ? 'This offer' : best.name} · {metric(best, s, fx)}
          </small>
        )}
      </section>
      {references.length > 0 && Number.isFinite(m.packProtein) && (
        <details className="thresholds">
          <summary>
            <Tags size={18} />
            Prices to beat
            <ChevronDown size={18} />
          </summary>
          {references.map((r) => (
            <div className="ref" key={r.id}>
              <b>
                {r.name} <Preferred active={preferred(data, r)} />
              </b>
              <small>
                {packLabel(r, fx)} for {r.grams} g · {day(r.priceConfirmedAt)}
              </small>
              <Limit p={p} refItem={r} detail />
            </div>
          ))}
        </details>
      )}
      <Facts p={p} data={data} />
    </>
  )
}
