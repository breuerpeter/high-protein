import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeftRight, CloudCheck, Package, Settings2, WifiOff } from 'lucide-react'
import { blank, fresh, type Product, type Data } from './model'
import { ConflictError, commit, load, validate } from './storage'
import { changeCategory, findMatch, save, start, type Action, type Draft } from './draft'
import { lookupOff } from './lookup'
import { useOffline } from './offline'
import Browse from './Browse'
import Settings from './Settings'
import Offer from './Offer'
import './style.css'

const consentKey = 'off-consent'
function readConsent() {
  try {
    return localStorage.getItem(consentKey) === 'yes'
  } catch {
    return false
  }
}
function App() {
  const [store, setStore] = useState<{ data: Data; revision: number }>()
  const [temporary, setTemporary] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [mine, setMine] = useState(false)
  const [settings, setSettings] = useState(false)
  const [usual, setUsual] = useState(false)
  const [draft, setDraft] = useState<Draft>()
  const [held, setHeld] = useState<Draft>()
  const [consent, setAllowed] = useState(readConsent)
  const [online, setOnline] = useState(navigator.onLine)
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const writing = useRef(false)
  const offline = useOffline()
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
          p: { ...latest, priceCents: draft.p.priceCents },
        })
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
  function setConsent(yes: boolean) {
    setAllowed(yes)
    if (!yes) cancelRequest()
    try {
      localStorage.setItem(consentKey, yes ? 'yes' : 'no')
    } catch {
      /* consent lasts this session */
    }
  }
  function allow() {
    if (consent) return true
    if (
      !confirm(
        'Allow online lookup on this device? Only the barcode or search terms and page you request go through this app to Open Food Facts. You can turn this off in Settings.',
      )
    )
      return false
    setConsent(true)
    return true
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
    change(held)
    setHeld(undefined)
    setUsual(false)
    window.scrollTo(0, 0)
  }
  function reset() {
    setHeld(undefined)
    setUsual(false)
    change()
    setMine(false)
    setSettings(false)
  }
  function choose(p?: Product, edit = false) {
    if (!leave()) return
    const item = p && (findMatch(data, p) ?? p)
    change(start(item, edit))
    setMine(false)
    window.scrollTo(0, 0)
  }
  function usualProduct() {
    setHeld(draft)
    change()
    setUsual(true)
    setMine(false)
    window.scrollTo(0, 0)
  }
  async function lookup(d: Draft) {
    if (!online || !allow()) return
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
  function useCode(barcode: string, remote: boolean) {
    const local = findMatch(data, { barcode })
    if (local) {
      choose(local)
      return
    }
    const d = start({ ...blank(), barcode }, true)
    change(d)
    window.scrollTo(0, 0)
    if (remote) void lookup(d)
  }
  async function submit(action: Action) {
    if (!draft || draft.receipt || stale) return
    const p = { ...draft.p, name: draft.p.name.trim() }
    const next = save(data, p, action)
    if (
      draft.custom &&
      next.products.some((o) => o.category === draft.custom!.id) &&
      !data.categories.some((c) => c.id === draft.custom!.id)
    )
      next.categories = [...data.categories, draft.custom]
    if (await write(next)) {
      const message = {
        price: 'Price confirmed',
        prefer: 'Preferred product saved',
        label: 'Product updated',
        new: 'Product saved',
      }[action]
      change({ ...draft, editing: false, p, receipt: { before: data, action: message } })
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
  return (
    <>
      <header>
        <div className="shell">
          <div className="brand">
            <img src="/mark.svg" alt="" width="34" height="34" />
            Protein Compare
          </div>
          <nav>
            {[false, true].map((list) => (
              <button
                key={String(list)}
                aria-current={mine === list ? 'page' : undefined}
                onClick={() => {
                  cancelRequest()
                  setMine(list)
                  window.scrollTo(0, 0)
                }}
              >
                {list ? <Package /> : <ArrowLeftRight />}
                {list ? 'My Products' : 'Compare'}
              </button>
            ))}
          </nav>
          <div className="tools">
            <small className="status" role="status">
              {!online ? <WifiOff /> : ready ? <CloudCheck /> : null}
              {ready
                ? 'Ready offline'
                : temporary
                  ? 'Temporary'
                  : offline.failed
                    ? 'Setup incomplete'
                    : 'Setting up…'}
            </small>
            <button
              className="icon"
              aria-label="Settings"
              onClick={() => {
                cancelRequest()
                setSettings(true)
              }}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className={draft && !mine ? 'offer' : 'browse'}>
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
        {offline.update && (
          <div className="notice">
            {draft || held ? 'Finish the current offer before updating.' : 'A new version is ready.'}
            <button disabled={!!(draft || held)} onClick={offline.apply}>
              Update app
            </button>
          </div>
        )}
        {(error || stale) && (
          <div className="notice error" role="alert">
            {error}
            {stale ? (
              <>
                <p>
                  The saved record for {latest?.name} changed. Reload its label to keep the new data and your
                  offer price.
                </p>
                <button onClick={() => review(true)}>Reload latest label</button>
                <button onClick={() => review()}>Keep my draft label</button>
              </>
            ) : (
              conflict && <button onClick={() => review()}>Review changes</button>
            )}
          </div>
        )}
        {!mine && draft ? (
          <Offer
            key={draft.p.id}
            draft={draft}
            data={data}
            write={write}
            set={change}
            busy={stale || conflict}
            finish={finish}
            submit={submit}
            usual={usual}
            add={usualProduct}
            make={toggle}
            lookup={() => lookup(draft)}
            loading={loading}
            online={online}
          />
        ) : (
          <Browse
            key={mine ? 'mine' : usual ? 'reference' : 'compare'}
            data={data}
            write={write}
            mine={mine}
            usual={!mine && usual}
            choose={choose}
            add={mine ? () => choose() : usualProduct}
            cancel={finish}
            code={useCode}
            online={online}
            allow={allow}
            toggle={toggle}
          />
        )}
      </main>
      {settings && (
        <Settings
          data={data}
          write={write}
          close={() => setSettings(false)}
          reset={reset}
          consent={consent}
          setConsent={setConsent}
          temporary={temporary}
          failure={error}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
