import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WifiOff } from 'lucide-react'
import { money } from './money'
import { Sheet } from './ui'
import { blank, fresh, type Product, type Data } from './model'
import { ConflictError, commit, load, validate } from './storage'
import {
  changeCategory,
  exampleOffer,
  findMatch,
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
import Offer from './Offer'
import './style.css'

const selectionKey = 'proteinz.lastProduct'
function lastSelection() {
  try {
    return localStorage.getItem(selectionKey)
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
  const [search, setSearch] = useState(false)
  const [catalog, setCatalog] = useState(false)
  const [selected, setSelected] = useState(lastSelection)
  function remember(id: string | null) {
    setSelected(id)
    try {
      if (id) localStorage.setItem(selectionKey, id)
      else localStorage.removeItem(selectionKey)
    } catch {
      // If preferences are blocked, the selection still lasts for this session.
    }
  }
  const [settings, setSettings] = useState(false)
  const [usual, setUsual] = useState(false)
  const [selection, setSelection] = useState(0)
  const [active, setDraft] = useState<Draft>()
  const [held, setHeld] = useState<Draft>()
  const picker = usual ? 'usual' : undefined
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(''), 2400)
    return () => clearTimeout(timer)
  }, [feedback])
  const selectedProduct = store?.data.products.find((p) => p.id === selected) ?? store?.data.products.at(-1)
  const home = useMemo(() => (selectedProduct ? start(selectedProduct) : exampleOffer()), [selectedProduct])
  const draft = active ?? home
  const browsing = mine || search || (usual && !active)
  const [online, setOnline] = useState(navigator.onLine)
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const writing = useRef(false)
  const offline = useOffline(() => {
    return (
      !browsing &&
      !document.querySelector('dialog[open], input:focus, select:focus') &&
      !writing.current &&
      !temporary &&
      !settings &&
      !active &&
      !held &&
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
    ['EUR', ...(store?.data.products ?? []).map((p) => p.priceCurrency), draft?.p.priceCurrency ?? 'EUR'],
    online,
  )
  if (!store) return <main role="status">Opening collection…</main>
  const { data, revision } = store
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
        if (selected && removed(selected)) remember(null)
        if (active?.base && removed(active.base.id)) setDraft(undefined)
        if (held?.base && removed(held.base.id)) setHeld(undefined)
      }
      setError('')
      if (!temporary && next.products.length > data.products.length)
        void navigator.storage?.persist?.().catch(() => false)
      return true
    } catch (e) {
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
    if (!conflict) setError('')
    setDraft(d)
  }
  function leave() {
    return !draft.changed || confirm('Discard the edited offer to start another?')
  }
  function finish() {
    setSearch(false)
    setCatalog(false)
    setMine(false)
    change(held)
    setHeld(undefined)
    setUsual(false)
    window.scrollTo(0, 0)
  }
  function reset() {
    remember(null)
    setSearch(false)
    setCatalog(false)
    setHeld(undefined)
    setUsual(false)
    cancelRequest()
    setDraft(undefined)
    setMine(false)
    setSettings(false)
  }
  function choose(p?: Product, edit = false) {
    if (edit && p?.id === draft.p.id) {
      change({ ...draft, editing: true })
      setMine(false)
      return
    }
    if (!leave()) return
    const item = p && (findMatch(data, p) ?? p)
    if (item && data.products.some((p) => p.id === item.id)) remember(item.id)
    setSearch(false)
    setCatalog(false)
    setSelection((n) => n + 1)
    change(start(item, edit))
    setMine(false)
    window.scrollTo(0, 0)
  }
  function usualProduct() {
    setSearch(false)
    setCatalog(false)
    setHeld(active)
    change()
    setUsual(true)
    setMine(false)
    window.scrollTo(0, 0)
  }
  async function lookup(d: Draft) {
    if (!online) return
    cancelRequest()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    try {
      const { product, warning } = await lookupOff(d.p.barcode, controller.signal)
      if (controller.signal.aborted) return
      const c = data.categories.find((c) => c.id === product.category)
      const base = c ? changeCategory(d.p, c) : d.p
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
      setDraft({
        ...d,
        p: merged,
        warning,
        editing: !(merged.category >= 0 && merged.grams && merged.kcal && merged.protein && merged.name),
      })
    } catch (e) {
      if (!controller.signal.aborted) setDraft({ ...d, warning: (e as Error).message })
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }
  function useCode(barcode: string) {
    const local = findMatch(data, { barcode })
    if (local) {
      choose(local)
      return
    }
    if (!leave()) return
    setMine(false)
    setSearch(false)
    setCatalog(false)
    const d = start({ ...blank(), barcode }, true)
    change(d)
    window.scrollTo(0, 0)
    void lookup(d)
  }
  async function submit(action: Action) {
    if (draft.example || stale || writing.current) return
    const p = { ...draft.p, name: draft.p.name.trim() }
    const next = save(data, p, action, draft.custom)
    const saved = next.products.find((item) => item.id === p.id)!
    if (!(await write(next))) return
    const amount = (item: Product) => money(item.priceCents / 100, item.priceCurrency)
    const message = {
      price: latest ? 'Saved price · ' + amount(latest) + ' → ' + amount(saved) : 'Price saved',
      prefer: 'Preferred product saved',
      label: 'Details saved',
      new: 'Product saved',
    }[action]
    setFeedback(message)
    remember(p.id)
    if (usual) {
      finish()
      return
    }
    const resumed = action === 'label' ? withTrial(saved, draft) : { ...start(saved), peer: draft.peer }
    change(resumed.changed || resumed.peer ? resumed : undefined)
    window.scrollTo(0, 0)
  }
  function toggle(p: Product) {
    const preferred = { ...data.preferred }
    if (preferred[p.category] === p.id) delete preferred[p.category]
    else preferred[p.category] = p.id
    void write({ ...data, preferred })
  }
  const ready = offline.ready && !temporary
  function closePicker() {
    setCatalog(false)
    if (mine) setMine(false)
    else if (search) setSearch(false)
    else finish()
  }
  function openSearch(examples = false) {
    setCatalog(examples)
    setMine(false)
    setSearch(true)
  }
  function openSettings() {
    cancelRequest()
    if (mine) setMine(false)
    setSettings(true)
  }
  const title = catalog
    ? 'Starter catalog'
    : mine
      ? 'My Products'
      : search
        ? 'Compare another'
        : 'Add your usual product'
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
        inert={browsing || settings}
        aria-hidden={browsing || settings || undefined}
        title={ready ? 'Ready offline' : undefined}
      >
        {!online && ready && (
          <small className="status" role="status">
            <WifiOff /> Offline
          </small>
        )}
        {notice}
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
        {offline.failed && (
          <div className="notice">
            Offline setup incomplete. {temporary ? '' : 'Saves still persist on this device.'}
            <button onClick={offline.retry}>Retry</button>
          </div>
        )}
        {feedback && (
          <div role="status" className="save-feedback">
            {feedback}
          </div>
        )}
        <Offer
          key={(picker ?? 'compare') + draft.p.id + selection}
          draft={draft}
          problem={problem}
          idle={!active}
          search={openSearch}
          manual={() => choose()}
          data={data}
          write={write}
          set={change}
          busy={stale || conflict}
          finish={finish}
          navigate={() => {
            cancelRequest()
            setMine(!mine)
          }}
          settings={openSettings}
          code={useCode}
          submit={submit}
          picker={picker}
          add={usualProduct}
          make={toggle}
          lookup={() => lookup(draft)}
          loading={loading}
          online={online}
        />
      </main>
      {browsing && (
        <Sheet key={mine ? 'mine' : (picker ?? 'search')} title={title} close={closePicker}>
          <Browse
            key={mine ? 'mine' : (picker ?? 'compare')}
            onCatalog={setCatalog}
            catalog={catalog}
            data={data}
            write={write}
            mine={mine}
            picker={picker}
            choose={choose}
            cancel={closePicker}
            code={useCode}
            online={online}
            toggle={toggle}
          />
          {mine && active && (
            <div className="collection-tools">
              <button aria-label="Discard" onClick={finish}>
                Discard offer
              </button>
            </div>
          )}
        </Sheet>
      )}
      {settings && (
        <Settings
          rates={notice}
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
