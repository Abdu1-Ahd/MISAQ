import { useEffect, useRef, useState } from 'react'

interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
}
type DetectorCtor = new (options: { formats: string[] }) => Detector

/** Live camera QR scanner. Uses the native BarcodeDetector, else jsQR (iOS Safari). Calls onResult once. */
export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | undefined
    let timer = 0

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser cannot use the camera. Enter the code instead.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      } catch {
        setError('Camera access was blocked. Allow the camera, or enter the code instead.')
        return
      }
      if (stopped || !video.current) return stream.getTracks().forEach((track) => track.stop())
      video.current.srcObject = stream
      await video.current.play().catch(() => undefined)

      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      const detector = Native ? new Native({ formats: ['qr_code'] }) : null
      const jsQR = detector ? null : (await import('jsqr')).default
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })

      const tick = async () => {
        const el = video.current
        if (stopped || !el) return
        if (el.readyState >= 2 && el.videoWidth > 0) {
          let text: string | undefined
          if (detector) {
            text = (await detector.detect(el).catch(() => []))[0]?.rawValue
          } else if (jsQR && context) {
            // A QR code reads fine at 640px; full camera frames only drain the battery.
            const scale = Math.min(1, 640 / el.videoWidth)
            canvas.width = Math.round(el.videoWidth * scale)
            canvas.height = Math.round(el.videoHeight * scale)
            context.drawImage(el, 0, 0, canvas.width, canvas.height)
            text = jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data
          }
          if (text && !stopped) {
            stopped = true
            onResult(text)
            return
          }
        }
        timer = window.setTimeout(() => void tick(), 200)
      }
      void tick()
    }

    void start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
    // onResult is intentionally read once: the scanner restarts only when mounted again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error) return <p role="alert" className="rounded-2xl bg-danger-light p-4 text-base text-danger-dark">{error}</p>
  return (
    <div className="relative overflow-hidden rounded-2xl bg-ink">
      <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Camera preview" />
      <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80" />
    </div>
  )
}
