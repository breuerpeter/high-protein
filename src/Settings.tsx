import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { defaults, fresh, type Data } from './model'
import { Credit, Sheet, TargetPicker, type Write } from './ui'
import { exportFile, parseBackup } from './storage'

type Props = {
  data: Data
  close: () => void
  write: Write
  reset: () => void
  consent: boolean
  setConsent: (yes: boolean) => void
  temporary: boolean
  failure: string
}
export default function Settings({
  data,
  close,
  write,
  reset,
  consent,
  setConsent,
  temporary,
  failure,
}: Props) {
  const [weights, setWeights] = useState(data.settings.weights)
  const [backup, setBackup] = useState<Data>()
  const [error, setError] = useState('')
  const total = weights.price + weights.calories + weights.quality
  const installed = matchMedia('(display-mode: standalone)').matches
  async function replace(next: Data) {
    if (
      confirm(
        (backup === next
          ? 'Replace this collection with the backup?'
          : 'Reset all personal products and preferences?') + ' Any open drafts will be lost.',
      ) &&
      (await write(next))
    ) {
      if (next !== backup) setConsent(false)
      reset()
    }
  }
  return (
    <Sheet title="Settings" close={close}>
      {failure && <p role="alert">{failure}</p>}
      <div className="line">
        <b>Compare for</b>
        <TargetPicker
          target={data.settings.targetGrams}
          change={(targetGrams) => write({ ...data, settings: { ...data.settings, targetGrams } })}
        />
      </div>
      <section className="settings">
        <h3>Balanced ranking</h3>
        <small>Higher weights give a factor more influence. Quality uses confidence-adjusted DIAAS.</small>
        {(['price', 'calories', 'quality'] as const).map((key) => (
          <label key={key} className="slider">
            {key[0].toUpperCase() + key.slice(1)}
            <input
              type="range"
              min="0"
              max="100"
              value={weights[key]}
              onChange={(e) => setWeights({ ...weights, [key]: +e.target.value })}
            />
            <span aria-hidden="true">{weights[key]}</span>
          </label>
        ))}
        {!total && <p role="alert">Set at least one positive weight.</p>}
        <div className="line">
          <button
            className="secondary"
            disabled={!total}
            onClick={async () => {
              if (await write({ ...data, settings: { ...data.settings, weights } })) close()
            }}
          >
            Apply weights
          </button>
          <button onClick={() => setWeights(defaults)}>Reset weights</button>
        </div>
      </section>
      <section className="settings">
        <h3>Backup &amp; recovery</h3>
        <small>
          {temporary
            ? 'Temporary session. Export before closing.'
            : 'Saved on this device. Clearing site data or losing your device can erase products. Browser tabs and installed apps may use separate storage.'}{' '}
          Backups are unencrypted.
        </small>
        <div className="wrap">
          <button className="secondary" onClick={() => exportFile(data)}>
            <Download size={17} />
            Export backup
          </button>
          <label className="picker secondary">
            <Upload size={17} />
            Choose backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setError('')
                setBackup(undefined)
                try {
                  setBackup(await parseBackup(file))
                } catch (e) {
                  setError((e as Error).message)
                }
              }}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        {backup && (
          <div className="notice">
            <b>
              {backup.products.length} products · {backup.categories.length} categories
            </b>
            <p>
              This replaces all products and settings. Export the current collection first to keep a copy.
            </p>
            <button className="primary" onClick={() => replace(backup)}>
              Restore backup
            </button>
          </div>
        )}
      </section>
      <section className="settings">
        <label className="line">
          <h3>Online lookup</h3>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        </label>
        <small>
          Only an explicit lookup sends the barcode or search terms and page through this app to Open Food
          Facts. Camera frames and saved products stay on this device.
        </small>
        <Credit />
      </section>
      {!installed && (
        <details>
          <summary>Install this app</summary>
          <p>Android · In Chrome, open the menu and tap Install app or Add to Home screen.</p>
          <p>iPhone · In Safari, tap Share → Add to Home Screen → Open as Web App.</p>
          <p>Open the icon once online and wait for “Ready offline”. Transfer products by JSON if needed.</p>
        </details>
      )}
      <button className="danger" onClick={() => replace(fresh())}>
        Reset personal data
      </button>
    </Sheet>
  )
}
