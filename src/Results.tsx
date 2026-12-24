import { Item } from '@/components/ui/item'
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Equal, Flag, Info, X } from 'lucide-react'
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { type Data, type Product, type Sort, nutrients } from './model'
import { delta, energyGap, metrics, moneyGap, percent, rank, relativeScore, threshold, verdict } from './math'
import { money, priceStep } from './money'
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
  sorts,
  TargetPicker,
} from './ui'
import './results.css'

type TryPrice = (cents: number) => void
const isExample = (p: Product) => p.id === p.starterId

function Reduction({ reduction }: { reduction: number }) {
  const { currency } = useExchange()
  // A converted pack price can sit a fraction of a tick above the winning amount.
  if (!Number.isFinite(reduction) || (reduction > 0 && reduction < priceStep(currency))) return null
  return (
    <small>
      {reduction === 0 ? (
        <>
          <Check size={14} /> Already cheaper
        </>
      ) : (
        money(reduction / 100, currency) + ' less to beat it.'
      )}
    </small>
  )
}
function Limit({ p, refItem: r, target }: { p: Product; refItem: Product; target: number }) {
  const fx = useExchange()
  const { max, match, reduction } = threshold(p, r, fx, target)
  if (!Number.isFinite(max)) return null
  return (
    <div className="result-limit-detail">
      {match !== null && <>Matches at {money(match / 100, fx.currency)}. </>}
      {max > 0 ? (
        <>
          Cheaper at <b>{money(max / 100, fx.currency)} or less</b> per {p.grams} g pack.
        </>
      ) : (
        'No positive pack price wins.'
      )}
      <Reduction reduction={reduction} />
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
        Compared with {r.name} · {isExample(r) ? 'Example price' : day(r.priceConfirmedAt)}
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
        : 'Category estimates come from the starter catalog. Change yours in Edit label.'),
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
      <h3>Per 100 g {p.basis}</h3>
      <dl>
        {nutrients.map(
          (key) =>
            p[key] !== null && (
              <div key={key}>
                <dt>{labels[key]}</dt>
                <dd>{p[key]} g</dd>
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
  setPeer: (id?: string) => void
  sortBy: (s: Sort) => void
  setTarget: (targetGrams: number) => void
  tryPrice?: TryPrice
}

// Use this same explicit choice for the ruler, dial color, verdict and winning price.
export function referenceFor(data: Data, p: Product, peer?: string) {
  return peer && peer !== p.id ? data.products.find((row) => row.id === peer) : undefined
}

function Comparison({
  p,
  data,
  reference: r,
  stop,
  tryPrice,
}: Pick<Props, 'p' | 'data' | 'tryPrice'> & {
  reference: Product
  stop: () => void
}) {
  const fx = useExchange()
  const [details, showDetails] = useState(false)
  const target = data.settings.targetGrams
  const { cost, headline, detail, summary } = verdict(p, r, target, fx)
  const { max } = threshold(p, r, fx, target)
  const name = p.name === r.name && p.grams !== r.grams ? r.grams + ' g ' + r.name : r.name
  const Icon = cost === 0 ? Equal : cost < 0 ? ArrowDownLeft : ArrowUpRight
  const limit = !Number.isFinite(max)
    ? 'Rate unavailable'
    : max > 0
      ? money(max / 100, fx.currency)
      : 'No lower price'
  const canTry = tryPrice && max > 0 && Number.isSafeInteger(max)
  const atLimit = p.priceCurrency === fx.currency && p.priceCents === max
  return (
    <section className="slab" aria-label={'Comparing with ' + name}>
      <div className="against">
        <span>Comparing with</span>
        <Preferred active={preferred(data, r)} />
        <b>{name}</b>
        <button className="stop" onClick={stop} aria-label="Stop comparing">
          <X size={18} />
        </button>
      </div>
      <button
        className="answer"
        onClick={() => showDetails(true)}
        aria-haspopup="dialog"
        aria-label={'Head to head · ' + name + ' · ' + summary}
      >
        <span
          className="verdict"
          aria-live="polite"
          aria-atomic="true"
          style={{ '--letters': Math.max(headline.length, 10) } as CSSProperties}
        >
          {Number.isFinite(cost) && <Icon aria-hidden />}
          {headline}
        </span>
        <small>
          Per {target} g protein{detail && ' · ' + detail}
        </small>
        <ChevronRight size={17} aria-hidden />
      </button>
      <button
        className="win"
        aria-label={canTry ? 'Try ' + limit + ' per pack' : undefined}
        disabled={!canTry || atLimit}
        onClick={() => tryPrice?.(max)}
      >
        <Flag size={17} aria-hidden />
        <span>Max pack price to win</span>
        <b>{limit}</b>
      </button>
      {details && (
        <Sheet title="Head to head" close={() => showDetails(false)}>
          <CompareTable p={p} r={r} data={data} />
          <Limit p={p} refItem={r} target={target} />
        </Sheet>
      )}
    </section>
  )
}

type RankRow = { product: Product; rank: number | null }

function RankingRows({
  rows,
  p,
  data,
  peer,
  choose,
}: Pick<Props, 'p' | 'data' | 'peer'> & {
  rows: RankRow[]
  choose: (id: string) => void
}) {
  const fx = useExchange()
  return rows.map(({ product: row, rank: n }) => {
    const own = row.id === p.id,
      selected = row.id === peer
    // The scope already shows our rank. Only peers belong in the inline list so
    // changing our price cannot move another product out from under a finger.
    if (own && !peer) return null
    const amount = metric(row, data.settings, fx)
    const pack = packLabel(row, fx, true)
    const favorite = preferred(data, row)
    const description = [peer && n ? 'Rank ' + n : '', 'Pack price ' + pack, favorite ? 'Favorite' : '']
      .filter(Boolean)
      .join(' · ')
    const label = own ? '' : selected ? 'Comparing with ' : 'Compare against '
    return (
      <Item key={row.id} asChild variant={own ? 'muted' : 'default'}>
        <button
          className="item ranked"
          disabled={own || selected}
          aria-current={own || undefined}
          aria-description={description}
          aria-label={label + (row.name || 'This offer') + ' · ' + row.grams + ' g · ' + amount}
          onClick={() => choose(row.id)}
        >
          {peer && <b>{n ?? '—'}</b>}
          <span className="grow">
            <span className="peer-name">
              <span>{row.name || 'This offer'}</span>
              <Preferred active={favorite} />
            </span>
            <small>
              {row.grams} g{row.basis === 'as sold' ? '' : ' ' + row.basis} · {pack}
              {selected ? ' · Comparing' : ''}
            </small>
          </span>
          <span className="amount">
            <b>{amount}</b>
          </span>
          {own ? <span className="pad-arrow" /> : selected ? <Check size={17} /> : <ChevronRight size={17} />}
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
}: Pick<Props, 'p' | 'data' | 'peer' | 'setPeer' | 'sortBy'>) {
  const fx = useExchange()
  const { sort, weights, targetGrams: t } = data.settings
  const [inCategory, filter] = useState(false)
  const [showList, show] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = scroll.current
  }, [peer, inCategory, sort])
  const others = data.products.filter((row) => row.id !== p.id)
  if (!others.length) return null
  const group = others.filter((row) => row.category === p.category)
  const category = catName(data, p.category)
  const allName = others.length === group.length ? category + ' · all products' : 'All products'
  function scope(name: string, peers: Product[], categoryOnly: boolean) {
    const ranked = rank(peers, p, sort, weights, fx, t)
    const position = ranked.find((row) => row.product.id === p.id)?.rank
    // Preserve membership and selection when the offer or an exchange rate is missing.
    // Saved products still sort normally when only the candidate is incomplete.
    const peerRanks = ranked.length ? [] : rank(peers, null, sort, weights, fx, t)
    const rows: RankRow[] = ranked.length
      ? ranked
      : [
          { product: p, rank: null },
          ...(peerRanks.length ? peerRanks : peers.map((product) => ({ product, rank: null }))),
        ]
    const summary = (
      <span className="scope" key={String(categoryOnly)}>
        <span>{name}</span>
        <strong>
          {position ? (
            <>
              {position} <small>of {rows.length}</small>
            </>
          ) : (
            '—'
          )}
        </strong>
      </span>
    )
    return { name, categoryOnly, rows, summary }
  }
  const all = scope(allName, others, false)
  const subset = group.length && group.length !== others.length ? scope(category, group, true) : null
  const scopes = subset ? [subset, all] : [all]
  const current = inCategory && subset ? subset : all
  const picker = (
    <SortPicker
      label="Rank by"
      sort={sort}
      change={(s) => {
        scroll.current = 0
        sortBy(s)
      }}
    />
  )
  const tabs = subset && (
    <div className="segments" role="group" aria-label="Ranking scope">
      {scopes.map((sc) => (
        <button
          key={String(sc.categoryOnly)}
          aria-pressed={sc === current}
          onClick={() => {
            if (sc !== current) {
              scroll.current = 0
              filter(sc.categoryOnly)
            }
          }}
        >
          {peer ? sc.name : sc.summary}
        </button>
      ))}
    </div>
  )
  const rows = (
    <RankingRows
      rows={current.rows}
      p={p}
      data={data}
      peer={peer}
      choose={(id) => {
        if (list.current) scroll.current = list.current.scrollTop
        setPeer(id)
        show(false)
      }}
    />
  )
  if (!peer)
    return (
      <section className="scoreboard expanded" aria-label="Rankings">
        <div className="rank-head">
          <h2>Rankings</h2>
          {picker}
        </div>
        {tabs || <div className="only-scope">{all.summary}</div>}
        <div className="solo-list" ref={list} role="group" aria-label="Select a product to compare">
          {rows}
        </div>
      </section>
    )
  return (
    <section className="scoreboard compact" aria-label="Rankings">
      <button className="open-ranks" aria-haspopup="dialog" onClick={() => show(true)}>
        <span className="rank-title">Rankings</span>
        <span className="rank-summary">
          {scopes.map((sc) => sc.summary)}
          <ChevronRight size={17} aria-hidden />
        </span>
      </button>
      {picker}
      {showList && (
        <Sheet title="Rankings" close={() => show(false)}>
          <div className="ranking-sheet">
            {tabs}
            <p>
              {sort === 'balanced' ? 'Balanced score' : sorts[sort] + ' per ' + t + ' g protein'} · Tap a
              product to compare
            </p>
            {rows}
          </div>
        </Sheet>
      )}
    </section>
  )
}

export default function Results({ p, data, peer, setPeer, sortBy, setTarget, tryPrice }: Props) {
  const [facts, showFacts] = useState(false)
  const fx = useExchange()
  const { targetGrams: t, weights } = data.settings
  const m = metrics(p, t, weights, fx)
  const reference = referenceFor(data, p, peer)
  const serving = decimal(m.foodGrams, 0) + ' g' + (p.basis === 'as sold' ? '' : ' ' + p.basis)
  const cost = money(m.cost, fx.currency)
  const energy = decimal(m.calories, 0) + ' kcal'
  return (
    <div className="results">
      <div className="result-unit">
        <TargetPicker target={t} change={setTarget} />
        <button
          className="metrics"
          aria-label="Nutrition & sources"
          aria-description={cost + ' per ' + t + ' g protein, ' + energy + ', ' + serving}
          aria-haspopup="dialog"
          onClick={() => showFacts(true)}
        >
          <strong>{cost}</strong>
          <span>{energy}</span>
          <span>
            {serving}
            <ChevronRight size={17} aria-hidden />
          </span>
        </button>
      </div>
      {reference && (
        <Comparison p={p} data={data} reference={reference} stop={() => setPeer()} tryPrice={tryPrice} />
      )}
      <Rankings key={p.id} p={p} data={data} peer={reference?.id} setPeer={setPeer} sortBy={sortBy} />
      {facts && (
        <Sheet title="Nutrition & sources" close={() => showFacts(false)}>
          <Facts p={p} data={data} />
        </Sheet>
      )}
    </div>
  )
}
