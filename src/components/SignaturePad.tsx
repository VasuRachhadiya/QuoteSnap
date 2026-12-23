import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Eraser, PenTool, RotateCcw, Save, Trash2 } from 'lucide-react'
import type { ClientSignature } from '../types/models.ts'
import { formatShortDate } from '../utils/format.ts'

interface Point {
  x: number
  y: number
}

interface SignaturePadProps {
  signature: ClientSignature | undefined
  defaultSignerName: string
  onSave: (signature: ClientSignature) => void
  onClearSaved: () => void
}

export function SignaturePad({
  signature,
  defaultSignerName,
  onSave,
  onClearSaved,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const drawingRef = useRef(false)
  const lastPointRef = useRef<Point | null>(null)
  const lastMidRef = useRef<Point | null>(null)

  const [editing, setEditing] = useState(!signature)
  const [hasInk, setHasInk] = useState(false)
  const [signerName, setSignerName] = useState(
    signature?.signedByName || defaultSignerName || '',
  )

  // Keep canvas sized crisply for HiDPI screens
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const rect = container.getBoundingClientRect()
    if (rect.width <= 0) return
    const cssWidth = Math.floor(rect.width)
    const cssHeight = 180
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)

    canvas.width = Math.floor(cssWidth * dpr)
    canvas.height = Math.floor(cssHeight * dpr)
    canvas.style.width = `${cssWidth}px`
    canvas.style.height = `${cssHeight}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 2.75
  }, [])

  useEffect(() => {
    if (!editing) return
    setupCanvas()
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (!hasInk) setupCanvas()
          })
        : null
    if (observer && containerRef.current) {
      observer.observe(containerRef.current)
    }
    return () => observer?.disconnect()
  }, [editing, hasInk, setupCanvas])

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    canvas.setPointerCapture(e.pointerId)
    const pt = getLocalPoint(e)
    drawingRef.current = true
    lastPointRef.current = pt
    lastMidRef.current = pt

    // Draw initial ink dot for quick taps
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 1.4, 0, Math.PI * 2)
    ctx.fill()
    setHasInk(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !lastPointRef.current || !lastMidRef.current) return

    const pt = getLocalPoint(e)
    const mid: Point = {
      x: (lastPointRef.current.x + pt.x) / 2,
      y: (lastPointRef.current.y + pt.y) / 2,
    }

    ctx.beginPath()
    ctx.moveTo(lastMidRef.current.x, lastMidRef.current.y)
    ctx.quadraticCurveTo(lastPointRef.current.x, lastPointRef.current.y, mid.x, mid.y)
    ctx.stroke()

    lastPointRef.current = pt
    lastMidRef.current = mid
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx && lastPointRef.current && lastMidRef.current) {
      ctx.beginPath()
      ctx.moveTo(lastMidRef.current.x, lastMidRef.current.y)
      ctx.lineTo(lastPointRef.current.x, lastPointRef.current.y)
      ctx.stroke()
    }
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // Ignore if capture already released
    }
    lastPointRef.current = null
    lastMidRef.current = null
  }

  const handleClearCanvas = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) {
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
    }
    setHasInk(false)
  }

  const handleSaveSignature = () => {
    const canvas = canvasRef.current
    if (!canvas || !hasInk) return
    const dataUrl = canvas.toDataURL('image/png')
    onSave({
      dataUrl,
      signedByName: signerName.trim() || defaultSignerName.trim() || 'Client',
      signedAt: new Date().toISOString(),
    })
    setEditing(false)
  }

  if (signature && !editing) {
    return (
      <div className="space-y-3 rounded-2xl border-2 border-emerald-500/50 bg-emerald-50/70 p-4 dark:border-emerald-600/60 dark:bg-emerald-950/35">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider">
                Client Approval Captured
              </p>
              <p className="text-[11px] font-semibold text-emerald-700/90 dark:text-emerald-200/80">
                {signature.signedByName} • {formatShortDate(signature.signedAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSignerName(signature.signedByName)
                setHasInk(false)
                setEditing(true)
              }}
              className="flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 text-xs font-bold text-slate-800 active:scale-95 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Re-sign
            </button>
            <button
              type="button"
              onClick={() => {
                onClearSaved()
                setHasInk(false)
                setEditing(true)
              }}
              aria-label="Remove signature"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 active:scale-95 dark:border-red-900 dark:bg-slate-800 dark:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white p-2">
          <img
            src={signature.dataUrl}
            alt={`Signature by ${signature.signedByName}`}
            className="mx-auto max-h-24 w-auto object-contain"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400 dark:bg-emerald-600 dark:text-white">
            <PenTool className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Client E-Signature Pad
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sign below with finger or stylus for on-site approval
            </p>
          </div>
        </div>
        {signature && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-xs font-bold text-slate-500 underline"
          >
            Cancel
          </button>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
          Signer Full Name
        </span>
        <input
          type="text"
          value={signerName}
          onChange={(e) => setSignerName(e.target.value)}
          placeholder={defaultSignerName || 'Enter client name'}
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
      </label>

      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white shadow-inner"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Signature drawing pad"
          className="block w-full cursor-crosshair touch-none"
        />
        {/* Baseline & sign cue */}
        <div className="pointer-events-none absolute inset-x-5 bottom-7 flex items-end gap-2 border-b border-slate-300 pb-0.5">
          <span className="text-lg font-bold leading-none text-slate-300">×</span>
        </div>
        {!hasInk && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-bold uppercase tracking-widest text-slate-300">
            Sign Here
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleClearCanvas}
          className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-extrabold text-slate-800 active:scale-[0.98] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          <Eraser className="h-4 w-4" />
          Clear
        </button>
        <button
          type="button"
          disabled={!hasInk}
          onClick={handleSaveSignature}
          className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-45"
        >
          <Save className="h-4 w-4" />
          Save Signature
        </button>
      </div>
    </div>
  )
}
