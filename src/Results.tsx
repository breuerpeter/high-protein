import { Item } from '@/components/ui/item'
import { Check, ChevronRight, Flag, Info } from 'lucide-react'
import { type CSSProperties, useId, useState } from 'react'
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
  make?: (p: Product) => void
}

// The offer ruler and the result must always use the same reference.
export function referenceFor(data: Data, p: Product, peer?: string): Product | undefined {
  return (
    data.products.find((r) => r.id === peer) ??
    data.products.find((r) => r.category === p.category && preferred(data, r)) ??
    data.products.find((r) => r.category === p.category && r.id === p.id)
  )
}

function Thresholds({
  p,
  data,
  reference,
  tryPrice,
}: {
  p: Product
  data: Data
  reference?: Product
  tryPrice?: TryPrice
}) {
  const fx = useExchange()
  const listId = useId()
  const examples = data.products.some(isExample)
  const byCost = rank(
    data.products.filter((o) => Number.isFinite(packPrice(o, fx))),
    null,
    'cost',
    data.settings.weights,
    fx,
    data.settings.targetGrams,
  ).map((r) => r.product)
  const category = byCost.filter((r) => r.category === p.category)
  const top = [reference, category.find((r) => preferred(data, r)), category[0]]
  const rows = new Set([...top.filter((r): r is Product => !!r && byCost.includes(r)), ...byCost])
  return (
    <div className="thresholds">
      <p>
        Maximum for this {p.grams} g pack to beat each {examples ? 'example' : 'product'} per{' '}
        {data.settings.targetGrams} g protein.{tryPrice && ' Tap to try.'}
      </p>
      {rows.size < data.products.length && <p>Some prices need exchange rates.</p>}
      {Array.from(rows, (r, index) => {
        const { max, match, reduction } = threshold(p, r, fx, data.settings.targetGrams)
        const price = money(max / 100, fx.currency)
        const canTry = tryPrice && max > 0 && Number.isSafeInteger(max)
        const details = listId + '-' + index
        return (
          <Item asChild key={r.id}>
            <button
              className="item result-ref"
              disabled={!canTry}
              aria-label={canTry ? 'Try ' + price : undefined}
              aria-describedby={canTry ? details + ' ' + details + '-amount' : undefined}
              onClick={() => tryPrice?.(max)}
            >
              <span className="grow" id={details}>
                {r.name} <Preferred active={preferred(data, r)} />
                <small>
                  {catName(data, r.category)} · {r.grams} g · {packLabel(r, fx, true)}
                </small>
                {!isExample(r) && <small>{day(r.priceConfirmedAt)}</small>}
              </span>
              <span className="amount" id={details + '-amount'}>
                <b>{max > 0 ? price : 'No lower price'}</b>
                {match !== null && <small>Matches at {money(match / 100, fx.currency)}</small>}
                <Reduction reduction={reduction} />
              </span>
            </button>
          </Item>
        )
      })}
    </div>
  )
}

function Headline({ text, cost }: { text: string; cost?: number }) {
  // Long currency codes and amounts fit inside the same line as a short verdict.
  const icon = cost !== undefined && Number.isFinite(cost)
  const units = text.length * 0.56 + (icon ? 1.4 : 0)
  return (
    <strong className="result-verdict" style={{ '--verdict-units': units } as CSSProperties}>
      {icon && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d={cost === 0 ? 'M5 9h14M5 15h14' : cost > 0 ? 'M5 19 19 5M6 5h13v13' : 'M5 5l14 14m-13 0h13V6'}
          />
        </svg>
      )}
      {text}
    </strong>
  )
}

function Direct({
  p,
  r,
  data,
  selected,
  open,
}: {
  p: Product
  r: Product
  data: Data
  selected: boolean
  open: () => void
}) {
  const fx = useExchange()
  const { cost, headline, detail, summary } = verdict(p, r, data.settings.targetGrams, fx)
  const star = preferred(data, r)
  const saved = !selected && !star && r.id === p.id
  const pack = p.name === r.name && p.grams !== r.grams ? r.grams + ' g ' + r.name : r.name
  const description = selected
    ? 'Selected product'
    : star
      ? 'Preferred ' + catName(data, r.category)
      : 'Saved price'
  return (
    <button
      className="direct"
      aria-haspopup="dialog"
      aria-label={'Head to head · ' + description + ' · ' + pack + ' · ' + summary}
      onClick={open}
    >
      <span className="result-lines" aria-live="polite" aria-atomic="true">
        <Headline text={headline} cost={cost} />
        <span className="result-reference">
          {detail && <span>{detail}</span>}
          <span>vs</span>
          <b>
            <Preferred active={star} />
            <span>{saved ? 'Saved price' : pack}</span>
          </b>
          <ChevronRight size={15} aria-hidden="true" />
        </span>
      </span>
    </button>
  )
}

function RankingList({
  rows,
  p,
  data,
  choose,
}: {
  rows: ReturnType<typeof rank>
  p: Product
  data: Data
  choose: (id: string) => void
}) {
  const fx = useExchange()
  const { sort, weights: w, targetGrams: t } = data.settings
  const first = rows[0].product
  const leader = {
    cost: rows[1]?.rank === 1 ? 'Tied for first' : 'Cheapest',
    calories: 'Fewest calories',
    balanced: 'Highest balanced score',
  }[sort]
  return (
    <div className="result-peers">
      <p>
        {sorts[sort]} per {t} g protein · Includes your offer
      </p>
      {sort === 'cost' && rows.some((row, i) => row.rank === rows[i - 1]?.rank) && (
        <small>
          Each product at least {money(priceStep(fx.currency) / 100, fx.currency)} cheaper lowers your rank by
          one.
        </small>
      )}
      {rows.map(({ product: r, rank: n }) => {
        const change = delta(r, first, t, fx)
        const gap =
          n === 1
            ? leader
            : sort === 'cost'
              ? '+' + moneyGap(change.cost, fx.currency)
              : sort === 'calories'
                ? '+' + energyGap(change.calories)
                : decimal(relativeScore(r, first, w, fx) - 100) + '%'
        return (
          <Item asChild key={r.id} variant={p.id === r.id ? 'muted' : 'default'}>
            <button disabled={p.id === r.id} className="item" onClick={() => choose(r.id)}>
              <b>{n}</b>
              <span className="grow">
                {r.name || 'This offer'} <Preferred active={preferred(data, r)} />
                <small>
                  {catName(data, r.category)} · {r.grams} g{r.basis === 'as sold' ? '' : ' ' + r.basis}
                </small>
              </span>
              <span className="amount">
                <b>{metric(r, data.settings, fx)}</b>
                <small>{gap}</small>
              </span>
            </button>
          </Item>
        )
      })}
    </div>
  )
}

type View = 'facts' | 'compare' | 'thresholds' | 'preferred' | 'category' | 'all'
export default function Results({ p, data, peer, setPeer, sortBy, setTarget, tryPrice, make }: Props) {
  const [view, show] = useState<View>()
  const limitId = useId()
  const close = () => show(undefined)
  const {
    settings: { targetGrams: t, sort, weights },
    products,
  } = data
  const fx = useExchange()
  const m = metrics(p, t, weights, fx)
  const same = products.filter((r) => r.category === p.category)
  const favorite = same.find((r) => preferred(data, r))
  const ref = referenceFor(data, p, peer)
  const picked = !!peer && ref?.id === peer
  const max = ref ? threshold(p, ref, fx, t).max : NaN
  const peers = {
    category: same.filter((r) => r.id !== p.id),
    all: products.filter((r) => r.id !== p.id),
  }
  // Category peers are a subset of all peers. Compare membership before price or rate validation.
  const combined = peers.category.length === peers.all.length
  const all = rank(peers.all, p, sort, weights, fx, t)
  const rows = {
    category: combined ? all : rank(peers.category, p, sort, weights, fx, t),
    all,
  }
  const category = catName(data, p.category)
  const scope = { category, all: combined ? category + ' · all products' : 'All products' }
  const hasPeers = peers.all.length > 0
  const openScope = view === 'category' || view === 'all' ? view : undefined
  function choose(id: string) {
    setPeer(id)
    close()
  }
  function unavailable(key: 'category' | 'all') {
    const missingRates = [p, ...peers[key]].some(
      (r) => r.priceCents > 0 && !Number.isFinite(packPrice(r, fx)),
    )
    return missingRates ? 'Rates needed for the full ranking.' : 'Complete the offer to see ranks.'
  }
  function ranking(key: 'category' | 'all') {
    if (!peers[key].length) return null
    const list = rows[key]
    const position = list.find((r) => r.product.id === p.id)?.rank
    return (
      <button
        className={position ? 'ranking' : 'rank-placeholder'}
        aria-description={position ? undefined : unavailable(key)}
        aria-haspopup="dialog"
        onClick={() => show(key)}
      >
        <span>
          {scope[key]} <ChevronRight size={15} aria-hidden="true" />
        </span>
        <strong>
          {position ? (
            <>
              {position} <span>of {list.length}</span>
            </>
          ) : (
            '—'
          )}
        </strong>
      </button>
    )
  }
  const solo = Number.isFinite(m.cost)
    ? money(m.cost, fx.currency) + ' per ' + t + ' g'
    : p.priceCents
      ? 'Cost unavailable'
      : 'Enter a price'
  const canPrefer = same.length > 0 && !!make
  const canChoose = canPrefer || hasPeers
  const soloResult = (
    <span className="result-lines" aria-live="polite">
      <Headline text={solo} />
      <span className="result-reference">
        {canPrefer
          ? 'Choose preferred'
          : hasPeers
            ? 'Compare with a saved product'
            : 'No saved comparison yet'}
        {canChoose && <ChevronRight size={15} aria-hidden="true" />}
      </span>
    </span>
  )
  return (
    <div className="results">
      <div className="result-unit">
        <TargetPicker target={t} change={setTarget} />
        <button
          className="metrics"
          aria-label="Nutrition & sources"
          aria-description={
            money(m.cost, fx.currency) +
            ' per ' +
            t +
            ' g protein, ' +
            decimal(m.calories, 0) +
            ' kcal, ' +
            decimal(m.foodGrams, 0) +
            ' g ' +
            p.basis
          }
          aria-haspopup="dialog"
          onClick={() => show('facts')}
        >
          <strong>{money(m.cost, fx.currency)}</strong>
          <span>{decimal(m.calories, 0)} kcal</span>
          <span>
            {decimal(m.foodGrams, 0)} g{p.basis === 'as sold' ? '' : ' ' + p.basis}
            <ChevronRight size={17} aria-hidden="true" />
          </span>
        </button>
      </div>
      <div className="comparison">
        {ref ? (
          <Direct p={p} r={ref} data={data} selected={picked} open={() => show('compare')} />
        ) : canChoose ? (
          <button
            className="direct"
            aria-haspopup="dialog"
            onClick={() => show(canPrefer ? 'preferred' : 'all')}
          >
            {soloResult}
          </button>
        ) : (
          <div className="direct">{soloResult}</div>
        )}
        {products.length > 0 && (
          <button
            className="limit"
            aria-label="Prices to beat"
            aria-describedby={limitId}
            aria-haspopup="dialog"
            onClick={() => show('thresholds')}
          >
            <Flag size={19} aria-hidden="true" />
            <span>Price to beat</span>
            <b id={limitId}>
              {!ref
                ? 'See all'
                : !Number.isFinite(m.packProtein)
                  ? '—'
                  : !Number.isFinite(max)
                    ? 'Rate unavailable'
                    : max > 0
                      ? money(max / 100, fx.currency) + ' or less'
                      : 'No lower price'}
            </b>
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {hasPeers && (
        <section className="rankings" aria-label="Rankings">
          <div className="result-sort">
            {picked ? (
              <button className="link" onClick={() => setPeer()}>
                {favorite ? 'Back to preferred' : 'Clear selection'}
              </button>
            ) : (
              <h2>Rankings</h2>
            )}
            <SortPicker label="Rank by" sort={sort} change={sortBy} />
          </div>
          <div className="result-scopes">
            {!combined && ranking('category')}
            {ranking('all')}
          </div>
        </section>
      )}
      {view === 'facts' && (
        <Sheet title="Nutrition & sources" close={close}>
          <Facts p={p} data={data} />
        </Sheet>
      )}
      {view === 'compare' && ref && (
        <Sheet title="Head to head" close={close}>
          <CompareTable p={p} r={ref} data={data} />
          <Limit p={p} refItem={ref} target={t} />
        </Sheet>
      )}
      {view === 'thresholds' && (
        <Sheet title="Prices to beat" close={close}>
          {!Number.isFinite(m.packProtein) ? (
            <p>Complete the label to see prices.</p>
          ) : (
            <Thresholds
              p={p}
              data={data}
              reference={ref}
              tryPrice={
                tryPrice &&
                ((cents) => {
                  tryPrice(cents)
                  close()
                })
              }
            />
          )}
        </Sheet>
      )}
      {view === 'preferred' && (
        <Sheet title="Choose preferred" close={close}>
          {same.map((r) => (
            <Item asChild key={r.id}>
              <button
                className="item"

                onClick={() => {
                  make?.(r)
                  close()
                }}
              >
                {r.name} · {r.grams} g
              </button>
            </Item>
          ))}
        </Sheet>
      )}
      {openScope && (
        <Sheet title={scope[openScope]} close={close}>
          {rows[openScope].length > 1 ? (
            <RankingList rows={rows[openScope]} p={p} data={data} choose={choose} />
          ) : (
            <div className="result-peers">
              <p>{unavailable(openScope)} Choose a comparison.</p>
              {peers[openScope].map((r) => (
                <Item asChild key={r.id}>
                  <button className="item" onClick={() => choose(r.id)}>
                    <span className="grow">
                      {r.name} <Preferred active={preferred(data, r)} />
                      <small>
                        {catName(data, r.category)} · {r.grams} g
                      </small>
                    </span>
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </Item>
              ))}
            </div>
          )}
        </Sheet>
      )}
    </div>
  )
}
