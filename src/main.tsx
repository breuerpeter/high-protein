import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SlidersHorizontal, WifiOff } from 'lucide-react'
import { Sheet } from './ui'
import { blank, fresh, type Product, type Data } from './model'
import { ConflictError, commit, load, validate } from './storage'
import { changeCategory, exampleOffer, findMatch, save, start, type Action, type Draft } from './draft'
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
  const [comparison, setComparison] = useState<Draft>()
  const [held, setHeld] = useState<Draft>()
  // Adding from My Products must leave the offer and its usual product intact.
  const [addition, setAddition] = useState<{ draft?: Draft }>()
  const adding = mine && !!addition
  const showCollection = mine && !adding
  const picker = adding ? 'add' : !mine && usual ? 'usual' : undefined
  const selectedProduct = store?.data.products.find((p) => p.id === selected) ?? store?.data.products.at(-1)
  const home = useMemo(() => (selectedProduct ? start(selectedProduct) : exampleOffer()), [selectedProduct])
  const active = adding ? addition.draft : comparison
  const draft = active ?? home
  const browsing = showCollection || search || (!!picker && !active)
  function setDraft(next?: Draft) {
    if (adding) setAddition({ draft: next })
    else setComparison(next)
  }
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
      !comparison &&
      !addition &&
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
    [
      'EUR',
      ...(store?.data.products ?? []).map((p) => p.priceCurrency),
      ...(draft?.receipt?.before.products ?? []).map((p) => p.priceCurrency),
      draft?.p.priceCurrency ?? 'EUR',
    ],
    online,
  )
  if (!store) return <main role="status">Opening collection…</main>
  const { data, revision } = store
  const latest = data.products.find((o) => o.id === draft?.p.id)
  const stale = !!(
    draft?.base &&
    !draft.receipt &&
    latest &&
    JSON.stringify(latest) !== JSON.stringify(draft.base)
  )
  function review(reload = false) {
    if (stale && latest && draft) {
      if (reload) {
        setDraft({
          ...start(latest),
          changed: true,
          price: draft.price,
          p: { ...latest, priceCents: draft.p.priceCents, priceCurrency: draft.p.priceCurrency },
        })
        if (!adding) setMine(false)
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
    return !(draft?.changed && !draft.receipt) || confirm('Discard the edited offer to start another?')
  }
  function finish() {
    setSearch(false)
    setCatalog(false)
    if (adding) {
      cancelRequest()
      if (!conflict) setError('')
      setAddition(undefined)
    } else {
      setMine(false)
      change(held)
      setHeld(undefined)
      setUsual(false)
    }
    window.scrollTo(0, 0)
  }
  function reset() {
    remember(null)
    setSearch(false)
    setCatalog(false)
    setHeld(undefined)
    setUsual(false)
    cancelRequest()
    setComparison(undefined)
    setAddition(undefined)
    setMine(false)
    setSettings(false)
  }
  function choose(p?: Product, edit = false) {
    if (!leave()) return
    const item = p && (findMatch(data, p) ?? p)
    if (item && data.products.some((p) => p.id === item.id)) remember(item.id)
    setSearch(false)
    setCatalog(false)
    setSelection((n) => n + 1)
    change(start(item, edit))
    if (!adding) setMine(false)
    window.scrollTo(0, 0)
  }
  function addProduct() {
    setCatalog(false)
    setAddition({})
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
    if (!adding) setMine(false)
    setSearch(false)
    setCatalog(false)
    const d = start({ ...blank(), barcode }, true)
    change(d)
    window.scrollTo(0, 0)
    void lookup(d)
  }
  async function submit(action: Action) {
    if (!draft || draft.receipt || stale) return
    const p = { ...draft.p, name: draft.p.name.trim() }
    const next = save(data, p, action, draft.custom)
    if (await write(next)) {
      remember(p.id)
      const message = {
        price: 'Price confirmed',
        prefer: 'Preferred product saved',
        label: 'Product updated',
        new: 'Product saved',
      }[action]
      change({ ...draft, example: undefined, editing: false, p, receipt: { before: data, action: message } })
      window.scrollTo(0, 0)
    }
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
    if (showCollection) setMine(false)
    else if (search) setSearch(false)
    else finish()
  }
  function openSearch() {
    setCatalog(false)
    setMine(adding)
    setSearch(true)
  }
  function openSettings() {
    cancelRequest()
    if (showCollection) setMine(false)
    setSettings(true)
  }
  const title = catalog
    ? 'Starter catalog'
    : showCollection
      ? 'My Products'
      : search
        ? 'Compare another'
        : picker === 'usual'
          ? 'Add your usual product'
          : 'Add product'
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
        <Sheet key={showCollection ? 'mine' : (picker ?? 'search')} title={title} close={closePicker}>
          <Browse
            key={showCollection ? 'mine' : (picker ?? 'compare')}
            onCatalog={setCatalog}
            onSearch={openSearch}
            data={data}
            write={write}
            mine={showCollection}
            picker={picker}
            choose={choose}
            add={showCollection ? addProduct : usualProduct}
            cancel={closePicker}
            code={useCode}
            online={online}
            toggle={toggle}
          />
          {showCollection && (
            <div className="collection-tools">
              <button onClick={openSettings}>
                <SlidersHorizontal size={17} />
                Settings
              </button>
              {active && !active.receipt && (
                <button aria-label="Discard" onClick={finish}>
                  Discard offer
                </button>
              )}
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
