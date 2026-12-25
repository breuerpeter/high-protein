import { Item } from '@/components/ui/item'
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Equal, Flag, Info, X } from 'lucide-react'
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { type Data, type Product, type Sort, nutrients } from './model'
import {
  delta,
  energyGap,
  metrics,
  moneyGap,
  percent,
  rank,
  relativeScore,
  threshold,
  verdict,
  validPrice,
} from './math'
import { labelUnit, packSize } from './label'
import { decimalText, moneyFromCents, money, priceStep } from './money'
import { kjOrigin } from './lookup'
import { useExchange } from './exchange'
import {
  catName,
  Credit,
  packLabel,
  day,
  decimal,
  isOffProduct,
  metric,
  preferred,
  Preferred,
  Sheet,
  SortPicker,
  TargetPicker,
} from './ui'
import './results.css'

const isExample = (p: Product) => p.id === 'bar' || p.id === 'yogurt'

function Limit({ p, refItem: r, target }: { p: Product; refItem: Product; target: number }) {
  const fx = useExchange()
  const { max, match, reduction } = threshold(p, r, fx)
  if (!Number.isSafeInteger(max)) return null
  return (
    <div className="result-limit-detail">
      {max > 0 ? (
        <>
          Break-even price · <b>{moneyFromCents(max, fx.currency)}</b> for this pack.{' '}
          {match === null
            ? 'Rounded down to the nearest payable price.'
            : 'Matches the cost per gram of protein.'}
          {delta(p, r, target, fx).cost < 0 && (
            <small>
              <Check size={14} /> Already cheaper
            </small>
          )}
          {reduction >= priceStep(fx.currency) && (
            <small>{money(reduction / 100, fx.currency)} less to reach break-even.</small>
          )}
        </>
      ) : (
        'No positive pack price reaches break-even.'
      )}
    </div>
  )
}
function foodAmount(pack: Product, grams: number) {
  return pack.grams ? (
    <>
      {decimal(grams, 0)} g <small>{pack.basis}</small>
    </>
  ) : (
    '—'
  )
}
function CompareTable({
  p,
  r,
  data,
  trip,
  trial,
}: Pick<Props, 'p' | 'data' | 'trip' | 'trial'> & { r: Product }) {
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
        Compared with {r.name} ·{' '}
        {isExample(r)
          ? 'Example price'
          : trial === r.id
            ? 'Trial price'
            : trip.some((t) => t.id === r.id)
              ? 'This trip'
              : day(r.priceConfirmedAt)}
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
            <td>{packSize(p)}</td>
            <td>{packSize(r)}</td>
          </tr>
          <tr>
            <th>Pack price</th>
            <td>{packLabel(p, fx, true)}</td>
            <td>{packLabel(r, fx, true)}</td>
          </tr>
          <tr>
            <th>Cost</th>
            <td>{money(a.cost, fx.currency)}</td>
            <td>{money(b.cost, fx.currency)}</td>
          </tr>
          <tr>
            <th>Difference</th>
            <td colSpan={2}>
              {d.cost === 0 ? 'Same cost' : gap(d.cost, b.cost, (n) => moneyGap(n, fx.currency))}
              {d.cost === 0 && money(a.cost, fx.currency) !== money(b.cost, fx.currency) && (
                <small>Gaps below {money(priceStep(fx.currency) / 100, fx.currency)} count as equal.</small>
              )}
            </td>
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
            <td>{foodAmount(p, a.foodGrams)}</td>
            <td>{foodAmount(r, b.foodGrams)}</td>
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
            <td>{Number.isFinite(b.utility) ? decimal(100) : '—'}</td>
          </tr>
        </tbody>
      </table>
      <small>Higher Balanced scores fit your weights better.</small>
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
        : 'Estimates use the selected category. Change yours in Edit label.'),
    'DIAAS confidence':
      'Lower confidence pulls the score toward 100. At 100% the full DIAAS counts. At 0% it has no effect.',
    'Adjusted DIAAS':
      'Balanced uses this score for quality. If DIAAS or its confidence is missing, quality is neutral (100).',
    Leucine:
      (p.origins.leucineMgPerG === 'Starter override'
        ? 'This estimate comes from the product label.'
        : p.origins.leucineMgPerG === 'Edited'
          ? 'You edited this value.'
          : 'Estimates use the selected category.') + ' Leucine does not affect rankings.',
    'Leucine confidence': 'This records how reliable the estimate seems. It does not change the amount.',
  }
  const missing = nutrients.filter((key) => p[key] === null)
  const details = [
    ['Barcode', p.barcode],
    ['Retailer', p.retailer],
    ['Notes', p.notes],
  ].filter(([, value]) => value.trim())
  const facts: [string, string | number][] = [
    ['Protein per pack', decimal(m.packProtein) + ' g'],
    [
      'Protein per ' + (fx.currency === 'EUR' ? 'euro' : fx.currency),
      Number.isFinite(m.x) ? decimal(m.x, m.x < 1 ? 4 : 1) + ' g' : '—',
    ],
    ['Protein per 100 kcal', Number.isFinite(m.y) ? decimal(m.y) + ' g' : '—'],
    ['DIAAS', p.diaas === null ? 'Unknown' : decimalText(p.diaas)],
    ['DIAAS confidence', p.diaasConfidence === null ? 'Unknown' : decimalText(p.diaasConfidence) + '%'],
    ['Adjusted DIAAS', adjusted(p, m.q)],
    ['Leucine', p.leucineMgPerG === null ? 'Unknown' : decimalText(p.leucineMgPerG) + ' mg/g protein'],
    ['Leucine confidence', p.leucineConfidence === null ? 'Unknown' : decimalText(p.leucineConfidence) + '%'],
    [
      'Leucine per ' + t + ' g protein',
      Number.isFinite(m.leucineGrams) ? decimal(m.leucineGrams, 2) + ' g' : 'Unknown',
    ],
  ]
  return (
    <div className="detail">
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
              {key === 'Protein per 100 kcal' && p.origins.kcal === kjOrigin && (
                <small>Energy converted from kJ</small>
              )}
            </dd>
            {expanded === key && <dd className="fact-help">{help[key]}</dd>}
          </div>
        ))}
      </dl>
      <h3>
        {labelUnit(p)} {p.servings ? '' : p.basis}
      </h3>
      <dl>
        {nutrients.map(
          (key) =>
            p[key] !== null && (
              <div key={key}>
                <dt>{labels[key]}</dt>
                <dd>
                  {typeof p[key] === 'number'
                    ? decimalText(p[key])
                    : '<' + decimalText(Number(p[key].slice(1)))}{' '}
                  g
                </dd>
              </div>
            ),
        )}
      </dl>
      {missing.length > 0 && <small>Not listed · {missing.map((key) => labels[key]).join(', ')}</small>}
      {details.length > 0 && (
        <>
          <h3>Product details</h3>
          <dl>
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {p.importedAt && (
        <p>
          Imported {day(p.importedAt)} · <Credit url={p.url} inline />
        </p>
      )}
      {p.url && /^https:\/\//i.test(p.url) && !(p.importedAt && isOffProduct(p.url)) && (
        <a target="_blank" rel="noreferrer" href={p.url}>
          Product source ↗
        </a>
      )}
    </div>
  )
}
type Props = {
  p: Product
  data: Data
  peer?: string
  trial?: string
  setPeer: (id?: string) => void
  sortBy: (s: Sort) => void
  setTarget: (targetGrams: number) => void
  trip: Product[]
}

// Use this same explicit choice for the ruler, dial color, verdict and break-even price.
export function referenceFor(data: Data, p: Product, peer?: string) {
  return peer && peer !== p.id ? data.products.find((row) => row.id === peer && row.priceCents) : undefined
}

function packDetails(
  row: Product,
  fx: ReturnType<typeof useExchange>,
  trip: Product[],
  trial?: string,
  single = false,
) {
  const price = row.priceCents ? packLabel(row, fx, true) : 'No price'
  const showTrip = (!single || row.priceCents) && trip.some((item) => item.id === row.id)
  const source = row.id === trial ? 'Trial' : showTrip ? 'This trip' : ''
  return [packSize(row), price, source].filter(Boolean).join(' · ')
}

function Comparison({
  p,
  data,
  reference: r,
  pair,
  stop,
  trial,
  trip,
}: Pick<Props, 'p' | 'data' | 'trip' | 'trial'> & {
  reference: Product
  pair: boolean
  stop: () => void
}) {
  const fx = useExchange()
  const [details, showDetails] = useState(false)
  const target = data.settings.targetGrams
  const { cost, headline, detail, summary } = verdict(p, r, target, fx)
  const { max } = threshold(p, r, fx)
  const name = p.name === r.name && p.grams !== r.grams ? packSize(r) + ' ' + r.name : r.name
  const Icon = cost === 0 ? Equal : cost < 0 ? ArrowDownLeft : ArrowUpRight
  const limit = !Number.isFinite(max)
    ? 'Rate unavailable'
    : !Number.isSafeInteger(max)
      ? 'Outside range'
      : max > 0
        ? moneyFromCents(max, fx.currency)
        : 'Below minimum'
  const waiting = !p.priceCents && validPrice(max)
  const title = waiting ? 'Pay up to ' + limit : headline
  return (
    <section className="slab" aria-label={'Comparing with ' + name}>
      <div className="against">
        <div>
          <div className="reference-name">
            <span>Comparing with</span>
            <Preferred active={preferred(data, r)} />
            <b>{pair ? r.name : name}</b>
          </div>
          {pair && <small>{packDetails(r, fx, trip, trial)}</small>}
        </div>
        <button className="stop" onClick={stop} aria-label="Stop comparing">
          <X size={18} />
        </button>
      </div>
      <button
        className={waiting ? 'answer guide' : 'answer'}
        onClick={() => showDetails(true)}
        aria-haspopup="dialog"
        aria-label={'Head to head · ' + name + ' · ' + (waiting ? title : summary)}
      >
        <span
          className="verdict"
          aria-live="polite"
          aria-atomic="true"
          style={{ '--letters': Math.max(title.length, 10) } as CSSProperties}
        >
          {waiting ? <Flag aria-hidden /> : Number.isFinite(cost) && <Icon aria-hidden />}
          {title}
        </span>
        {!waiting && (
          <small>
            Per {target} g protein{detail && ' · ' + detail}
          </small>
        )}
        <ChevronRight size={17} aria-hidden />
      </button>
      {!waiting && (
        <div className="win">
          <Flag size={17} aria-hidden />
          <span>Break-even price</span>
          <b>{limit}</b>
        </div>
      )}
      {details && (
        <Sheet title="Head to head" close={() => showDetails(false)}>
          <CompareTable trial={trial} p={p} r={r} data={data} trip={trip} />
          <Limit p={p} refItem={r} target={target} />
        </Sheet>
      )}
    </section>
  )
}

function canGuide(candidate: Product, reference: Product, fx: ReturnType<typeof useExchange>) {
  return (
    !candidate.priceCents && !!reference.priceCents && validPrice(threshold(candidate, reference, fx).max)
  )
}

// A pair has just one action. A missing metric in a larger ranking gets a dash.
type RankRow = { product: Product; rank?: number | null }

function RankingRows({
  rows,
  p,
  data,
  peer,
  choose,
  trial,
  trip,
}: Pick<Props, 'p' | 'data' | 'peer' | 'trip' | 'trial'> & {
  rows: RankRow[]
  choose: (id: string) => void
}) {
  const fx = useExchange()
  const firstChoice = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    // The card shortens the list only on the first choice. Reveal a clipped
    // checkmark then, but leave the scroll position alone on subsequent switches.
    firstChoice.current?.scrollIntoView({ block: 'nearest' })
    firstChoice.current = null
  }, [peer])
  return rows.map(({ product: row, rank: n }) => {
    const selected = row.id === peer
    const single = n === undefined
    const action = row.priceCents ? 'Compare' : canGuide(row, p, fx) ? 'See what to pay' : 'Enter price'
    const amount = single ? action : metric(row, data.settings, fx)
    const favorite = preferred(data, row)
    const description = [
      n ? 'Rank ' + n : '',
      row.priceCents ? 'Pack price ' + packLabel(row, fx, true) : 'No price',
      row.id === trial ? 'Trial' : '',
      favorite ? 'Favorite' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const label = selected ? 'Comparing with ' : row.priceCents ? 'Compare against ' : action + ' for '
    return (
      <Item key={row.id} asChild variant={selected ? 'muted' : 'default'}>
        <button
          className="item ranked"
          aria-pressed={single ? undefined : selected}
          aria-disabled={selected || undefined}
          aria-description={description}
          aria-label={
            label + (row.name || 'This offer') + ' · ' + packSize(row) + (single ? '' : ' · ' + amount)
          }
          onClick={(event) => {
            if (selected) return
            if (!peer) firstChoice.current = event.currentTarget
            choose(row.id)
          }}
        >
          {!single && (
            <span className="rank-number" aria-hidden>
              {n ?? '—'}
            </span>
          )}
          <span className="grow">
            <span className="peer-name">
              <span>{row.name || 'This offer'}</span>
              <Preferred active={favorite} />
            </span>
            <small>{packDetails(row, fx, trip, trial, single)}</small>
          </span>
          <span className="amount">
            <b>{amount}</b>
          </span>
          {selected ? <Check size={17} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
        </button>
      </Item>
    )
  })
}

function Rankings({
  p,
  data,
  peer,
  setPeer,
  sortBy,
  trial,
  trip,
  others,
}: Omit<Props, 'setTarget'> & { others: Product[] }) {
  const fx = useExchange()
  const { sort, weights, targetGrams: t } = data.settings
  const [inCategory, filter] = useState(false)
  const group = others.filter((row) => row.category === p.category)
  const hasScopes = group.length > 0 && group.length < others.length
  const categoryOnly = hasScopes && inCategory
  const choices = categoryOnly ? group : others
  const reverse = choices.length === 1 && canGuide(choices[0], p, fx)

  // Rank the live offer with its peers before separating it from the tappable rows.
  const ranked = rank(choices, p, sort, weights, fx, t)
  const position = ranked.find((row) => row.product.id === p.id)?.rank
  const valid = new Set(ranked.map((row) => row.product.id))
  const rows = [
    ...ranked.filter((row) => row.product.id !== p.id),
    ...choices.filter((row) => !valid.has(row.id)).map((product) => ({ product, rank: null })),
  ]
  // Size the rank column by membership. Ties and incomplete input can change the displayed digits.
  const digits = String(choices.length + 1).length
  return (
    <section
      className="scoreboard"
      aria-label="Rankings"
      style={{ '--rank-digits': digits } as CSSProperties}
    >
      <div className="rank-head">
        {hasScopes ? (
          <div className="segments" role="group" aria-label="Ranking scope">
            <button className="scope" aria-pressed={categoryOnly} onClick={() => filter(true)}>
              <span>{catName(data, p.category)}</span>
            </button>
            <button className="scope" aria-pressed={!categoryOnly} onClick={() => filter(false)}>
              All products
            </button>
          </div>
        ) : (
          <h2>Rankings</h2>
        )}
        <SortPicker label="Rank by" sort={sort} change={sortBy} />
      </div>
      <Item className="rank-current" role="group" aria-current="true" aria-label="Offer">
        <strong>{position ? position + ' of ' + ranked.length : '—'}</strong>
        <span className="grow">{p.name}</span>
        <span className="amount">{metric(p, data.settings, fx)}</span>
      </Item>
      {!peer && (
        <p className="rank-hint">
          {reverse ? 'Tap the unpriced pack to see what to pay.' : 'Choose a product to compare'}
        </p>
      )}
      <div
        key={sort + categoryOnly}
        className="rank-list"
        role="group"
        aria-label="Select a product to compare"
      >
        <RankingRows trial={trial} trip={trip} rows={rows} p={p} data={data} peer={peer} choose={setPeer} />
      </div>
    </section>
  )
}

export default function Results({ p, data, peer, setPeer, sortBy, setTarget, trip, trial }: Props) {
  const [facts, showFacts] = useState(false)
  const fx = useExchange()
  const { targetGrams: t, weights } = data.settings
  const m = metrics(p, t, weights, fx)
  const reference = referenceFor(data, p, peer)
  const others = data.products.filter((row) => row.id !== p.id)
  const packs = +(t / m.packProtein).toFixed(2)
  const serving = p.grams
    ? decimal(m.foodGrams, 0) + ' g' + (p.basis === 'as sold' ? '' : ' ' + p.basis)
    : (packs === 0 ? '<' + decimalText(0.01) : decimalText(packs)) + (packs === 1 ? ' pack' : ' packs')
  const cost = money(m.cost, fx.currency)
  const energy = Number.isFinite(m.calories) ? decimal(m.calories, 0) + ' kcal' : ''
  return (
    <div className="results">
      <div className="result-unit">
        <TargetPicker target={t} change={setTarget} />
        <button
          className="metrics"
          aria-label="Nutrition & sources"
          aria-description={cost + ' per ' + t + ' g protein, ' + (energy ? energy + ', ' : '') + serving}
          aria-haspopup="dialog"
          onClick={() => showFacts(true)}
        >
          <strong>{cost}</strong>
          {energy && <span>{energy}</span>}
          <span>
            {serving}
            <ChevronRight size={17} aria-hidden />
          </span>
        </button>
      </div>
      {reference && (
        <Comparison
          trial={trial}
          p={p}
          data={data}
          reference={reference}
          pair={others.length === 1}
          stop={() => setPeer()}
          trip={trip}
        />
      )}
      {others.length === 0 && (
        <div className="solo-insight">
          <div className="pack-pair" aria-hidden="true">
            <div className="pack-back" />
            <div className="pack-front">
              <i />
              <em />
            </div>
          </div>
          <strong>
            {p.priceCents
              ? 'Add a second product'
              : decimalText(+m.packProtein.toFixed(2)) + ' g protein in this pack'}
          </strong>
          <p>
            {p.priceCents
              ? 'You can leave its price blank.'
              : 'Enter shelf price or add a pack with a known price.'}
          </p>
        </div>
      )}
      {others.length === 1 && !reference && (
        <RankingRows
          rows={[{ product: others[0] }]}
          p={p}
          data={data}
          trip={trip}
          trial={trial}
          choose={setPeer}
        />
      )}
      {others.length > 1 && (
        <Rankings
          others={others}
          trial={trial}
          trip={trip}
          key={p.id}
          p={p}
          data={data}
          peer={reference?.id}
          setPeer={setPeer}
          sortBy={sortBy}
        />
      )}
      {facts && (
        <Sheet title="Nutrition & sources" close={() => showFacts(false)}>
          <Facts p={p} data={data} />
        </Sheet>
      )}
    </div>
  )
}
