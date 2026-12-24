import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { moneyFromCents } from './money'
import { Sheet } from './ui'
import { resume, useTrip } from './trip'
import { other, blank, fresh, type Product, type Data } from './model'
import { ConflictError, commit, load, validate } from './storage'
import {
  changeCategory,
  exampleOffer,
  findMatch,
  hasChanges,
  save,
  start,
  withTrial,
  type Action,
  type Draft,
} from './draft'
import { lookupOff } from './lookup'
import { useOffline } from './offline'
import { ExchangeContext, useRates } from './exchange'
import Browse from './Browse'
import Settings from './Settings'
import Offer, { type AddMode } from './Offer'
import './style.css'
import './registry.css'

const selectionKey = 'proteinz.lastProduct'
const tripSelectionKey = 'proteinz.tripProduct'
function lastSelection(recent: Product[]) {
  try {
    const id = localStorage.getItem(tripSelectionKey)
    return recent.some((p) => p.id === id) ? id : localStorage.getItem(selectionKey)
  } catch {
    return null
  }
}
function App() {
  const [store, setStore] = useState<{ data: Data; revision: number }>()
  const [temporary, setTemporary] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [mine, setMine] = useState(false)
  const [adding, setAdding] = useState<AddMode>()
  const trip = useTrip()
  const [selected, setSelected] = useState(() => lastSelection(trip.items.map((row) => row.p)))
  function remember(id: string | null, onTrip = false) {
    setSelected(id)
    try {
      if (onTrip && id) {
        localStorage.setItem(tripSelectionKey, id)
        return
      }
      localStorage.removeItem(tripSelectionKey)
      if (id) localStorage.setItem(selectionKey, id)
      else localStorage.removeItem(selectionKey)
    } catch {
      // If preferences are blocked, the selection still lasts for this session.
    }
  }
  const [capture, setCapture] = useState<Draft>()
  const [fullLabel, setFullLabel] = useState(false)
  const quickDirty = useRef(false)
  const [settings, setSettings] = useState(false)
  const [selection, setSelection] = useState(0)
  const [active, setDraft] = useState<Draft>()
  const beforeAdd = useRef<Draft | undefined>(undefined)
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(''), 2400)
    return () => clearTimeout(timer)
  }, [feedback])
  const trips = useMemo(
    () => trip.items.filter((item) => store && !findMatch(store.data, item.p)),
    [trip.items, store?.data.products],
  )
  const home = useMemo(() => {
    const saved = store?.data.products
    const chosen = saved?.find((p) => p.id === selected)
    if (chosen) return start(chosen)
    const recent = trips.find((row) => row.p.id === selected)
    if (recent) return resume(recent)
    if (saved?.length) return start(saved.at(-1))
    if (trips.length) return resume(trips.at(-1)!)
    return exampleOffer(store?.data.settings.currency)
  }, [store?.data.products, selected, trips, store?.data.settings.currency])
  const draft = active ?? home
  const browsing = mine || !!adding
  const [online, setOnline] = useState(navigator.onLine)
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const writing = useRef(false)
  const [pendingTarget, setTarget] = useState<number>()
  // A picker can outpace IndexedDB. Apply only the latest choice to the latest committed data.
  useEffect(() => {
    if (!store || pendingTarget === undefined || writing.current) return
    const { data } = store
    if (conflict || pendingTarget === data.settings.targetGrams) {
      setTarget(undefined)
      return
    }
    void write({ ...data, settings: { ...data.settings, targetGrams: pendingTarget } })
  }, [store, pendingTarget, conflict])
  const offline = useOffline(() => {
    return (
      !browsing &&
      !document.querySelector('dialog[open], input:focus, select:focus') &&
      !writing.current &&
      pendingTarget === undefined &&
      !temporary &&
      !settings &&
      (!active ||
        (!!active.base &&
          !hasChanges(active) &&
          !active.editing &&
          !active.peer &&
          !active.peerTrial &&
          !active.warning)) &&
      !error &&
      !conflict
    )
  })
  useEffect(() => {
    load()
      .then(setStore)
      .catch(() => {
        setTemporary(true)
        setStore({ revision: 0, data: fresh() })
      })
    const network = () => setOnline(navigator.onLine)
    window.addEventListener('online', network)
    window.addEventListener('offline', network)
    return () => {
      window.removeEventListener('online', network)
      window.removeEventListener('offline', network)
    }
  }, [])
  const { fx, notice } = useRates(
    store?.data.settings.currency ?? 'EUR',
    [
      ...(store?.data.products ?? []),
      ...trips.map((row) => row.p),
      draft.p,
      ...(draft.peerTrial ? [draft.peerTrial] : []),
    ]
      .filter((p) => p.priceCents)
      .map((p) => p.priceCurrency),
    online,
  )
  if (!store) return <main role="status">Opening collection…</main>
  const { data, revision } = store
  const available = { ...data, products: [...data.products, ...trips.map((row) => row.p)] }
  const latest = data.products.find((o) => o.id === draft?.p.id)
  const stale = !!(
    draft?.base &&
    latest &&
    JSON.stringify(latest) !== JSON.stringify({ ...draft.base, priceConfirmedAt: latest.priceConfirmedAt })
  )
  function review(reload = false) {
    if (stale && latest && draft) {
      if (reload) {
        setDraft(withTrial(latest, draft))
        setMine(false)
      } else {
        if (
          !confirm(
            'Keep your draft label? Updating the product will overwrite changes to this label from the other tab.',
          )
        )
          return
        setDraft({ ...draft, base: latest })
      }
    }
    setConflict(false)
    setError('')
  }
  function cancelRequest() {
    request.current?.abort()
    setLoading(false)
  }
  async function write(next: Data) {
    if (writing.current || conflict) return false
    writing.current = true
    try {
      if (temporary) validate(next)
      const updated = temporary ? revision + 1 : await commit(next, revision)
      setStore({ data: next, revision: updated })
      // Removing a saved item also removes any trial derived from that record.
      if (next.products.length < data.products.length) {
        const removed = (id: string) => !next.products.some((item) => item.id === id)
        if (selected && data.products.some((row) => row.id === selected) && removed(selected)) remember(null)
        if (active?.base && removed(active.base.id)) setDraft(undefined)
      }
      setError('')
      if (!temporary && next.products.length > data.products.length)
        void navigator.storage?.persist?.().catch(() => false)
      return true
    } catch (e) {
      setTarget(undefined)
      if (e instanceof ConflictError) {
        try {
          setStore(await load())
          setConflict(true)
          setSettings(false)
        } catch {
          setError('Could not reload your collection. Try again.')
          return false
        }
      }
      setError((e as Error).message || 'Cannot save. Export a backup and check available storage.')
      return false
    } finally {
      writing.current = false
    }
  }
  function change(d?: Draft) {
    cancelRequest()
    setCapture(undefined)
    if (!d?.editing || adding !== 'manual') {
      setAdding(undefined)
      setFullLabel(false)
    }
    if (d) {
      const item = trip.record(d, available.products, adding ?? d.fromScan)
      if (item) {
        if (item.id !== selected) remember(item.id, true)
        if (item.peer !== d.peer) d = { ...d, peer: item.peer }
      }
    }
    if (!conflict) setError('')
    setDraft(d)
  }
  function leave() {
    if (
      draft.example ||
      (!draft.editing &&
        !draft.base &&
        trips.some((row) => row.p.id === draft.p.id) &&
        (!draft.price || draft.p.priceCents))
    )
      return true
    return !hasChanges(draft) || confirm('Discard the edited offer to start another?')
  }
  function finish() {
    const incomplete =
      draft.editing &&
      !!(adding || draft.fromScan || draft.copiedGrams) &&
      !trips.some((row) => row.p.id === draft.p.id)
    if (!draft.base && !draft.example) {
      trip.remove(draft.p.id)
      if (selected === draft.p.id) remember(lastSelection([]))
    }
    setMine(false)
    change(incomplete ? beforeAdd.current : undefined)
    window.scrollTo(0, 0)
  }
  function reset() {
    trip.clear()
    remember(null)
    setAdding(undefined)
    cancelRequest()
    setDraft(undefined)
    setMine(false)
    setSettings(false)
  }
  function replaceLabel(match: Product) {
    const recent = trips.find((row) => row.p.id === match.id)
    // The confirmation replaces only the draft being edited, never another saved record.
    if (!draft.base) trip.remove(draft.p.id)
    if (recent) {
      remember(match.id, true)
      setDraft(resume(recent))
      setAdding(undefined)
      setFullLabel(false)
    } else {
      remember(match.id)
      change(withTrial(match, draft))
    }
    setMine(false)
  }
  function openUnpriced(id: string) {
    const row = trips.find((item) => item.p.id === id)
    if (!row || row.p.priceCents) return
    if (!draft.p.priceCents && hasChanges(draft) && !leave()) return
    // A changed saved price can be used as a reference without writing it to either store.
    const priced = !!draft.p.priceCents
    change({
      ...resume(row),
      peer: priced ? draft.p.id : undefined,
      peerTrial: priced && draft.base && draft.changed ? draft.p : draft.peerTrial,
    })
    setFeedback('')
    setSelection((n) => n + 1)
    window.scrollTo(0, 0)
  }
  function choose(p: Product) {
    setFeedback('')
    const saved = findMatch(data, p)
    const recent = trips.find((row) => row.p.id === p.id)
    if (p.id !== draft.p.id && !leave()) return
    if (adding === 'search') trip.rememberSearch()
    if (p.id === draft.p.id) {
      setAdding(undefined)
      setMine(false)
      return
    }
    if (saved) remember(saved.id)
    setSelection((n) => n + 1)
    if (recent) remember(recent.p.id, true)
    cancelRequest()
    setAdding(undefined)
    const next = recent ? resume(recent) : start(saved ?? p)
    const trial = draft.peerTrial
    if (trial && trial.id === p.id && saved) {
      setDraft(withTrial(saved, start(trial)))
    } else {
      setDraft(next)
    }
    if (!conflict) setError('')
    setMine(false)
    window.scrollTo(0, 0)
  }
  async function lookup(d: Draft, initial = false) {
    if (!online || d.p.servings !== undefined) return
    cancelRequest()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    try {
      const { product, warning } = await lookupOff(d.p.barcode, controller.signal)
      if (controller.signal.aborted) return
      const c = data.categories.find((c) => c.id === product.category)
      const base = c ? changeCategory(d.p, c) : d.p.category === -1 ? changeCategory(d.p, other) : d.p
      const merged = { ...base, ...product, origins: { ...base.origins, ...product.origins } }
      for (const k of Object.keys(d.p.origins) as (keyof Product)[]) {
        if (d.p.origins[k] === 'Edited') {
          Object.assign(merged, { [k]: d.p[k] })
          merged.origins[k] = 'Edited'
        }
      }
      if (d.p.origins.category === 'Edited')
        Object.assign(merged, {
          basis: d.p.basis,
          diaas: d.p.diaas,
          diaasConfidence: d.p.diaasConfidence,
          leucineMgPerG: d.p.leucineMgPerG,
          leucineConfidence: d.p.leucineConfidence,
        })
      if (initial) {
        setSelection((n) => n + 1)
        window.scrollTo(0, 0)
      }
      setAdding(undefined)
      change({
        ...d,
        p: merged,
        warning,
        editing: !(
          merged.category >= 0 &&
          (!d.custom || d.custom.category.name.trim()) &&
          !d.invalid.length &&
          merged.grams &&
          merged.grams !== d.copiedGrams &&
          merged.protein &&
          merged.name
        ),
      })
    } catch (e) {
      if (controller.signal.aborted) return
      const failed = { ...d, warning: (e as Error).message }
      if (initial) setCapture(failed)
      else setDraft(failed)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }
  function useCode(barcode: string) {
    if (adding === 'scan') setAdding(undefined)
    const local = findMatch(available, { barcode })
    if (local) {
      choose(local)
      return
    }
    if (!leave()) return
    setMine(false)
    const d: Draft = {
      ...start({ ...blank(), priceCurrency: data.settings.currency, barcode }, true),
      fromScan: adding === 'search' ? 'search' : 'scan',
    }
    // Keep the previous offer intact while a new code is pending. Manual input
    // and a successful lookup both finish the same acquisition.
    setCapture(d)
    setAdding('manual')
    void lookup(d, true)
  }
  async function submit(action: Action) {
    if (draft.example || stale || writing.current) return
    const p = { ...draft.p, name: draft.p.name.trim() }
    const next = save(data, p, action, draft.custom?.category)
    const saved = next.products.find((item) => item.id === p.id)!
    if (!(await write(next))) return
    const amount = (item: Product) => moneyFromCents(item.priceCents, item.priceCurrency)
    const message = {
      price: latest ? 'Saved price · ' + amount(latest) + ' → ' + amount(saved) : 'Price saved',
      prefer: 'Preferred product saved',
      label: 'Details saved',
      new: 'Product saved',
    }[action]
    const item = trip.record(draft, available.products, adding ?? draft.fromScan, true)
    setFeedback(message)
    remember(p.id)
    const resumed =
      action === 'label'
        ? withTrial(saved, draft)
        : { ...start(saved), peer: item?.peer ?? draft.peer, peerTrial: draft.peerTrial }
    change(resumed.changed || resumed.peer || resumed.peerTrial ? resumed : undefined)
    window.scrollTo(0, 0)
  }
  function toggle(p: Product) {
    const preferred = { ...data.preferred }
    if (preferred[p.category] === p.id) delete preferred[p.category]
    else preferred[p.category] = p.id
    void write({ ...data, preferred })
  }
  const ready = offline.ready && !temporary
  function switchAdd(mode?: AddMode) {
    if (mode === adding) return
    if (mode && !adding) {
      if (mode === 'scan' && trip.fallback) mode = trip.fallback
      beforeAdd.current = active
      setFeedback('')
    }
    if (adding === 'manual') {
      if ((fullLabel ? hasChanges(draft) : quickDirty.current) && !confirm('Discard this label?')) return
      cancelRequest()
      setCapture(undefined)
      if (fullLabel) setDraft(beforeAdd.current)
      quickDirty.current = false
      setFullLabel(false)
    }
    setAdding(mode)
  }
  function openSettings() {
    setFeedback('')
    cancelRequest()
    if (mine) setMine(false)
    setSettings(true)
  }
  const problem = (error || stale) && (
    <div className="notice error" role="alert">
      {error}
      {stale ? (
        <>
          <p>
            The saved record for {latest?.name} changed. Reload its label to keep the new data and your offer
            price.
          </p>
          <button onClick={() => review(true)}>Reload latest label</button>
          <button onClick={() => review()}>Keep my draft label</button>
        </>
      ) : (
        conflict && <button onClick={() => review()}>Review changes</button>
      )}
    </div>
  )
  return (
    <ExchangeContext value={fx}>
      <main
        className="offer"
        inert={mine || settings}
        aria-hidden={mine || settings || undefined}
        title={ready ? 'Ready offline' : undefined}
      >
        {temporary && (
          <div className="notice">
            Storage unavailable. Saves last only in this tab. Export a backup before closing.{' '}
            <button
              onClick={() => {
                if (confirm('Retry storage by reloading? Export any temporary products first.'))
                  location.reload()
              }}
            >
              Retry storage
            </button>
          </div>
        )}
        {trip.unavailable && (
          <div role="alert" className="notice">
            This trip is available in this tab only. Save products to keep them.
          </div>
        )}
        {feedback && (
          <div role="status" className="save-feedback">
            {feedback}
          </div>
        )}
        <Offer
          key={selection}
          draft={draft}
          setTarget={setTarget}
          problem={problem}
          idle={!active}
          mode={adding}
          fullLabel={fullLabel}
          capture={capture}
          cancelLookup={cancelRequest}
          replaceLabel={replaceLabel}
          trip={trips.map((row) => row.p)}
          quickDirty={(value) => {
            quickDirty.current = value
          }}
          newLabel={(next) => {
            if (!capture && !leave()) return
            quickDirty.current = false
            setFullLabel(next.editing)
            change(next)
            window.scrollTo(0, 0)
          }}
          switchAdd={switchAdd}
          camera={trip.camera}
          openUnpriced={openUnpriced}
          choose={choose}
          data={data}
          write={write}
          set={change}
          busy={stale || conflict}
          finish={finish}
          navigate={() => {
            setFeedback('')
            cancelRequest()
            setMine(!mine)
          }}
          settings={openSettings}
          code={useCode}
          submit={submit}
          make={toggle}
          lookup={() => lookup(draft)}
          loading={loading}
          online={online}
        />
      </main>
      {mine && (
        <Sheet title="My Products" close={() => setMine(false)}>
          <Browse
            data={data}
            write={write}
            mine
            trip={trips.map((row) => row.p)}
            choose={choose}
            code={useCode}
            online={online}
            toggle={toggle}
          />
        </Sheet>
      )}
      {settings && (
        <Settings
          rates={notice}
          retryOffline={offline.failed ? offline.retry : undefined}
          data={data}
          write={write}
          close={() => setSettings(false)}
          reset={reset}
          temporary={temporary}
          failure={error}
        />
      )}
    </ExchangeContext>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
