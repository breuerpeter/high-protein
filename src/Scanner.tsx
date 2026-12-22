import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { validGTIN } from './gtin'

type Detector = { detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorClass = {
  new (options: { formats: string[] }): Detector
  getSupportedFormats(): Promise<string[]>
}

async function nativeDetector() {
  const Native = (window as Window & { BarcodeDetector?: DetectorClass }).BarcodeDetector
  if (!Native?.getSupportedFormats) return
  const supported = await Native.getSupportedFormats()
  const formats = ['ean_8', 'ean_13', 'upc_a']
  if (formats.every((f) => supported.includes(f))) return new Native({ formats })
}

async function localReader() {
  const { BrowserMultiFormatOneDReader, BarcodeFormat } = await import('@zxing/browser')
  const { DecodeHintType } = await import('@zxing/library')
  const formats = [BarcodeFormat.EAN_8, BarcodeFormat.EAN_13, BarcodeFormat.UPC_A]
  return new BrowserMultiFormatOneDReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]))
}

type Props = { onCode(code: string): void; onClose(): void }

export default function Scanner({ onCode, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const stop = useRef(() => {})
  const finished = useRef(false)

  function finish(value?: string) {
    if (finished.current) return
    if (value !== undefined && !validGTIN(value)) {
      setError(true)
      return
    }
    finished.current = true
    stop.current()
    if (value === undefined) onClose()
    else onCode(value)
  }

  const scanned = useEffectEvent(finish)
  useEffect(() => {
    const screen = video.current!
    let stream: MediaStream | undefined
    let cancelled = false
    let timer: number | undefined
    const teardown = () => {
      cancelled = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      screen.srcObject = null
    }
    stop.current = teardown
    function background() {
      if (document.hidden) scanned()
    }
    function close() {
      scanned()
    }

    async function run() {
      if (cancelled || document.hidden) return
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      })
      // Permission may have been granted after the sheet was already closed.
      if (cancelled) return teardown()
      screen.srcObject = stream
      await screen.play()
      let detector = await nativeDetector().catch(() => undefined)
      let reader: Awaited<ReturnType<typeof localReader>> | undefined
      async function frame() {
        if (cancelled) return
        let result: string | undefined
        if (detector) {
          try {
            const matches = await detector.detect(screen)
            result = matches.find((match) => validGTIN(match.rawValue))?.rawValue
          } catch {
            detector = undefined
          }
        } else {
          reader ??= await localReader()
          try {
            result = reader.decode(screen).getText()
          } catch {
            // The decoder throws for out-of-focus frames and failed checksums.
          }
        }
        if (cancelled) return
        if (result && validGTIN(result)) return scanned(result)
        timer = window.setTimeout(() => frame().catch(fail), 160)
      }
      await frame()
    }

    function fail() {
      if (cancelled) return
      teardown()
      setUnavailable(true)
    }
    document.addEventListener('visibilitychange', background)
    window.addEventListener('pagehide', close)
    window.addEventListener('popstate', close)
    void Promise.resolve().then(run).catch(fail)
    return () => {
      teardown()
      document.removeEventListener('visibilitychange', background)
      window.removeEventListener('pagehide', close)
      window.removeEventListener('popstate', close)
    }
  }, [])

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        finish(code.trim())
      }}
    >
      {!unavailable && (
        <video
          ref={video}
          playsInline
          muted
          autoPlay
          aria-label="Camera preview"
          style={{ width: '100%', maxHeight: '35dvh', borderRadius: 12, background: '#131e1f' }}
        />
      )}
      <p role="status">
        {unavailable
          ? 'Camera unavailable. Enter the barcode below.'
          : 'Center the barcode in the camera view or type its digits.'}
      </p>
      <label>
        Barcode
        <input
          inputMode="numeric"
          autoComplete="off"
          placeholder="8, 12, 13 or 14 digits"
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
            setError(false)
          }}
          aria-invalid={error}
        />
      </label>
      {error && <p role="alert">Check the barcode length and digits.</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
        <button type="submit" className="primary">
          Use barcode
        </button>
        <button type="button" className="secondary" onClick={() => finish()}>
          Cancel
        </button>
      </div>
    </form>
  )
}
