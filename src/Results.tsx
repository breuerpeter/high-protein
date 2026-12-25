import { Input } from '@/components/ui/input'
import { Item, ItemGroup } from '@/components/ui/item'
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Equal, Flag, Info, X } from 'lucide-react'
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { type Data, type Product, type Sort, nutrients } from './model'
import {
  delta,
  energyGap,
  metrics,
  moneyGap,
  percent,
  parsePrice,
  rank,
  relativeScore,
  threshold,
  verdict,
  validPrice,
} from './math'
import { labelUnit, packSize } from './label'
import { decimalText, moneyFromCents, money, priceStep, places, symbol, type Currency } from './money'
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

function Limit({
  p,
  refItem: r,
  target,
  forPack = 'this pack',
}: {
  p: Product
  refItem: Product
  target: number
  forPack?: string
}) {
  const fx = useExchange()
  const { max, match, reduction } = threshold(p, r, fx)
  if (!Number.isSafeInteger(max)) return null
  return (
    <div className="result-limit-detail">
      {max > 0 ? (
        <>
          Break-even price · <b>{moneyFromCents(max, fx.currency)}</b> for {forPack}.{' '}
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
function CompareTable({ p, r, data, trip }: Pick<Props, 'p' | 'data' | 'trip'> & { r: Product }) {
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
  pricePeer: (id: string, cents: number, currency: Currency) => void
  setPeer: (id?: string) => void
  sortBy: (s: Sort) => void
  setTarget: (targetGrams: number) => void
  trip: Product[]
}

// Use this same explicit choice for the ruler, dial color, verdict and break-even price.
export function referenceFor(data: Data, p: Product, peer?: string) {
  return peer && peer !== p.id ? data.products.find((row) => row.id === peer) : undefined
}

function packDetails(row: Product, fx: ReturnType<typeof useExchange>, trip: Product[], single = false) {
  const price = row.priceCents ? packLabel(row, fx, true) : 'No price'
  const showTrip = (!single || row.priceCents) && trip.some((item) => item.id === row.id)
  const source = showTrip ? 'This trip' : ''
  return [packSize(row), price, source].filter(Boolean).join(' · ')
}

// Only an unpriced trip pack can accept a price here. Keep partial input out of the
// ranking and commit the complete amount in one step, without activating the pack.
function PeerPrice({
  name,
  id,
  pricePeer,
  hasGuide,
}: Pick<Props, 'pricePeer'> & { name: string; id: string; hasGuide: boolean }) {
  const { currency } = useExchange()
  const [invalid, setInvalid] = useState(false)
  const decimals = places(currency)
  return (
    <label className="peer-price">
      {invalid ? (
        <span role="alert">{decimals ? 'Positive · up to 2 decimals' : 'Positive whole amount'}</span>
      ) : (
        <span>{hasGuide ? 'Shelf price' : 'Price for ' + name}</span>
      )}
      <span>{symbol(currency)}</span>
      <Input
        aria-label={'Shelf price for ' + name + ' (' + currency + ')'}
        aria-invalid={invalid}
        inputMode={decimals ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        autoComplete="off"
        placeholder="Enter price"
        onChange={() => setInvalid(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        onBlur={({ currentTarget }) => {
          const cents = parsePrice(currentTarget.value, currency)
          if (cents) pricePeer(id, cents, currency)
          else setInvalid(!!currentTarget.value)
        }}
      />
    </label>
  )
}

function Comparison({
  p,
  data,
  reference: r,
  stop,
  trip,
  pricePeer,
}: Pick<Props, 'p' | 'data' | 'trip' | 'pricePeer'> & {
  reference: Product
  stop: () => void
}) {
  const fx = useExchange()
  const [details, showDetails] = useState(false)
  const target = data.settings.targetGrams
  const { cost, headline, detail, summary } = verdict(p, r, target, fx)
  const needsPrice = !r.priceCents
  const bothBlank = needsPrice && !p.priceCents
  // Only the limit changes direction. The dial, verdict and table always describe the active pack first.
  const [pack, benchmark] = needsPrice ? [r, p] : [p, r]
  const { max } = threshold(pack, benchmark, fx)
  const sameName = data.products.some(
    (row) => row.id !== r.id && row.name === r.name && packSize(row) !== packSize(r),
  )
  const name = sameName ? packSize(r) + ' ' + r.name : r.name
  const Icon = cost === 0 ? Equal : cost < 0 ? ArrowDownLeft : ArrowUpRight
  const limit = !Number.isFinite(max)
    ? 'Rate unavailable'
    : !Number.isSafeInteger(max)
      ? 'Outside range'
      : max > 0
        ? moneyFromCents(max, fx.currency)
        : 'Below minimum'
  const guide = !pack.priceCents && validPrice(max)
  const title = bothBlank
    ? 'Enter either shelf price'
    : guide
      ? 'Pay up to ' + limit
      : needsPrice
        ? limit
        : headline
  const subtitle = needsPrice
    ? bothBlank
      ? ''
      : 'for ' + name
    : guide
      ? ''
      : 'Per ' + target + ' g protein' + (detail ? ' · ' + detail : '')
  return (
    <section className="slab" aria-label={'Comparing with ' + name}>
      <div className="against">
        <div className="reference-name">
          <span>Comparing with</span>
          <b>{name}</b>
        </div>
        <button className="stop" onClick={stop} aria-label="Stop comparing">
          <X size={18} />
        </button>
      </div>
      <button
        className={guide && !needsPrice ? 'answer guide' : 'answer'}
        onClick={() => showDetails(true)}
        aria-haspopup="dialog"
        aria-label={'Head to head · ' + name + ' · ' + (guide || needsPrice ? title : summary)}
      >
        <span
          className="verdict"
          aria-live="polite"
          aria-atomic="true"
          style={{ '--letters': Math.max(title.length, 10) } as CSSProperties}
        >
          {guide ? <Flag aria-hidden /> : Number.isFinite(cost) && <Icon aria-hidden />}
          {title}
        </span>
        {subtitle && <small>{subtitle}</small>}
        <ChevronRight size={17} aria-hidden />
      </button>
      {needsPrice
        ? !data.settings.currencyPending && (
            <PeerPrice
              key={r.id + fx.currency}
              id={r.id}
              name={name}
              hasGuide={guide}
              pricePeer={pricePeer}
            />
          )
        : !guide && (
            <div className="win">
              <Flag size={17} aria-hidden />
              <span>Break-even price</span>
              <b>{limit}</b>
            </div>
          )}
      {details && (
        <Sheet title="Head to head" close={() => showDetails(false)}>
          <CompareTable p={p} r={r} data={data} trip={trip} />
          <Limit p={pack} refItem={benchmark} target={target} forPack={needsPrice ? name : undefined} />
        </Sheet>
      )}
    </section>
  )
}

// A pair has just one action. A missing metric in a larger ranking gets a dash.
type RankRow = { product: Product; rank?: number | null }

function PeerSummary({
  product,
  data,
  trip,
  single = false,
}: Pick<Props, 'data' | 'trip'> & { product: Product; single?: boolean }) {
  const fx = useExchange()
  return (
    <span className="grow">
      <span className="peer-name">
        <span>{product.name || 'This offer'}</span>
        <Preferred active={preferred(data, product)} />
      </span>
      <small>{packDetails(product, fx, trip, single)}</small>
    </span>
  )
}

function RankingRows({
  rows,
  showRanks = false,
  data,
  choose,
  trip,
}: Pick<Props, 'data' | 'trip'> & {
  rows: RankRow[]
  showRanks?: boolean
  choose: (id: string, keyboard: boolean) => void
}) {
  const fx = useExchange()
  return rows.map(({ product: row, rank: n }) => {
    const single = n === undefined
    const amount = single ? 'Compare' : metric(row, data.settings, fx)
    const description = [
      showRanks && n ? 'Rank ' + n : '',
      row.priceCents ? 'Pack price ' + packLabel(row, fx, true) : 'No price',
      preferred(data, row) ? 'Favorite' : '',
    ]
      .filter(Boolean)
      .join(' · ')
    return (
      <Item key={row.id} asChild>
        <button
          className="item ranked"
          aria-description={description}
          aria-label={
            'Compare against ' +
            (row.name || 'This offer') +
            ' · ' +
            packSize(row) +
            (single ? '' : ' · ' + amount)
          }
          onClick={(event) => choose(row.id, event.detail === 0)}
        >
          {!single && (
            <span className="rank-number" aria-hidden>
              {showRanks && (n ?? '—')}
            </span>
          )}
          <PeerSummary product={row} data={data} trip={trip} single={single} />
          <span className="amount">
            <b>{amount}</b>
          </span>
          <ChevronRight size={17} aria-hidden />
        </button>
      </Item>
    )
  })
}

function Rankings({
  p,
  data,
  reference,
  setPeer,
  sortBy,
  trip,
  others,
}: Pick<Props, 'p' | 'data' | 'trip' | 'setPeer' | 'sortBy'> & { others: Product[]; reference?: Product }) {
  const fx = useExchange()
  const { sort, weights, targetGrams: t } = data.settings
  const [inCategory, filter] = useState(false)
  const pair = useRef<HTMLDivElement>(null)
  const selection = useRef<'keyboard' | 'pointer' | null>(null)
  function choose(id: string, keyboard: boolean) {
    selection.current = keyboard ? 'keyboard' : 'pointer'
    setPeer(id)
  }
  useLayoutEffect(() => {
    // The chosen button has left the list. Keep the new pair in view and return
    // keyboard focus to it without scrolling the remaining choices back to the top.
    if (!selection.current) return
    if (selection.current === 'keyboard') pair.current?.focus({ preventScroll: true })
    pair.current?.scrollIntoView({ block: 'nearest' })
    selection.current = null
  }, [reference?.id])
  const group = others.filter((row) => row.category === p.category)
  const hasScopes = group.length > 0 && group.length < others.length
  const categoryOnly = hasScopes && inCategory
  const choices = categoryOnly ? group : others

  // Rank the live offer with its peers before separating it from the tappable rows.
  const ranked = rank(choices, p, sort, weights, fx, t)
  const showRanks = ranked.length > 1
  const positions = new Map(ranked.map(({ product, rank }) => [product.id, rank]))
  function placement(product: Product) {
    const n = positions.get(product.id)
    return showRanks && n ? n + ' of ' + ranked.length : ''
  }
  function packName(product: Product) {
    return p.name === reference?.name ? product.name + ' ' + packSize(product) : product.name
  }
  const rows = [
    ...ranked,
    ...choices.filter((row) => !positions.has(row.id)).map((product) => ({ product, rank: null })),
  ].filter(({ product }) => product.id !== p.id && product.id !== reference?.id)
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
      <ItemGroup
        className="rank-pair"
        role="group"
        ref={pair}
        tabIndex={reference ? -1 : undefined}
        aria-label={reference ? packName(p) + ' versus ' + packName(reference) : undefined}
      >
        <Item className="rank-current" role="group" aria-current="true" aria-label="Offer">
          <strong>{placement(p) || (showRanks ? '—' : '')}</strong>
          <span className="grow">{p.name}</span>
          <span className="amount">{metric(p, data.settings, fx)}</span>
        </Item>
        {reference && (
          <Item className="rank-reference">
            <span className="rank-marker">
              <span className="versus" aria-hidden>
                VS
              </span>
              <small className="reference-rank">{placement(reference)}</small>
            </span>
            <PeerSummary product={reference} data={data} trip={trip} />
            <span className="amount">{metric(reference, data.settings, fx)}</span>
          </Item>
        )}
      </ItemGroup>
      {!reference && <p className="rank-hint">Compare with…</p>}
      {rows.length > 0 && (
        <div
          key={sort + categoryOnly}
          className="rank-list"
          role="group"
          aria-label="Select a product to compare"
        >
          <RankingRows trip={trip} rows={rows} showRanks={showRanks} data={data} choose={choose} />
        </div>
      )}
    </section>
  )
}

export default function Results({ p, data, peer, setPeer, sortBy, setTarget, trip, pricePeer }: Props) {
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
    <div
      className="results"
      // Blurring can reorder the list or shorten the card. Let the original button
      // receive its click before the inline field commits, including on touch.
      onMouseDown={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button') &&
          event.currentTarget.querySelector('.peer-price input:focus')
        )
          event.preventDefault()
      }}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button'))
          event.currentTarget.querySelector<HTMLInputElement>('.peer-price input:focus')?.blur()
      }}
    >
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
          p={p}
          data={data}
          reference={reference}
          pricePeer={pricePeer}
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
        <RankingRows rows={[{ product: others[0] }]} data={data} trip={trip} choose={setPeer} />
      )}
      {others.length > 1 && (
        <Rankings
          others={others}
          trip={trip}
          key={p.id}
          p={p}
          data={data}
          reference={reference}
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
