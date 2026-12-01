import { useEffect, useRef, useState } from 'react'
import { createDecartClient, models, type RealTimeClient } from '@decartai/sdk'
import { AI_TRYON } from '@/core/config/aiTryOnConfig'
import { supabase } from '@/core/supabase/supabaseClient'

export type AiTryOnStatus = 'idle' | 'connecting' | 'connected' | 'generating' | 'reconnecting' | 'error'

export interface AiGarment {
  /** Stable identity of what is being worn (product + colour). */
  key: string
  prompt: string
  enhance: boolean
  image: string | null
}

interface DecartTokenResponse {
  apiKey?: string
  error?: string
}

/** Fetches a short-lived client token from the `decart-token` Edge Function. */
async function fetchClientToken(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<DecartTokenResponse>(AI_TRYON.tokenFunction, {
    method: 'POST',
  })
  if (error) throw new Error(`Could not get an AI try-on token: ${error.message}`)
  if (!data?.apiKey) throw new Error(data?.error ?? 'AI try-on token response was empty')
  return data.apiKey
}

/**
 * Streams the camera through Decart's realtime virtual try-on while a garment
 * is selected and the tab is visible. Changing the garment updates the running
 * session instead of reconnecting; clearing it disconnects (billing stops).
 */
export function useDecartTryOn(cameraStream: MediaStream | null, garment: AiGarment | null) {
  const [status, setStatus] = useState<AiTryOnStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState === 'visible')
  const clientRef = useRef<RealTimeClient | null>(null)
  const garmentRef = useRef(garment)
  const appliedKeyRef = useRef<string | null>(null)

  useEffect(() => {
    garmentRef.current = garment
  }, [garment])

  // Stop paying for frames nobody is watching.
  useEffect(() => {
    let timeout: number | undefined
    const onChange = () => {
      window.clearTimeout(timeout)
      if (document.visibilityState === 'visible') setTabVisible(true)
      else timeout = window.setTimeout(() => setTabVisible(false), AI_TRYON.hiddenDisconnectMs)
    }
    document.addEventListener('visibilitychange', onChange)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', onChange)
    }
  }, [])

  const active = cameraStream !== null && garment !== null && tabVisible

  // Session lifecycle: connect while active, disconnect otherwise.
  useEffect(() => {
    if (!active || !cameraStream) return
    let cancelled = false
    const initial = garmentRef.current
    const decart = createDecartClient({ apiKeyProvider: fetchClientToken })
    const model = models.realtime(AI_TRYON.model as Parameters<typeof models.realtime>[0])

    const start = async () => {
      setStatus('connecting')
      setError(null)
      setSeconds(0)
      try {
        const client = await decart.realtime.connect(cameraStream, {
          model,
          resolution: AI_TRYON.resolution,
          // The page mirrors the video with CSS; keep the stream un-mirrored like the raw camera.
          mirror: false,
          onRemoteStream: (stream) => {
            if (!cancelled) setRemoteStream(stream)
          },
          onConnectionChange: (state) => {
            if (cancelled) return
            setStatus(state === 'disconnected' ? 'idle' : state)
          },
          initialState: initial
            ? {
                prompt: { text: initial.prompt, enhance: initial.enhance },
                ...(initial.image ? { image: initial.image } : {}),
              }
            : undefined,
        })
        if (cancelled) {
          client.disconnect()
          return
        }
        appliedKeyRef.current = initial?.key ?? null
        clientRef.current = client
        client.on('generationTick', ({ seconds: s }) => setSeconds(s))
        client.on('error', (err) => {
          setError(err.message)
          setStatus('error')
        })
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not start AI try-on')
        setStatus('error')
      }
    }
    void start()

    return () => {
      cancelled = true
      clientRef.current?.disconnect()
      clientRef.current = null
      appliedKeyRef.current = null
      setRemoteStream(null)
      setStatus('idle')
    }
  }, [active, cameraStream])

  // Garment / colour changes: update the live session in place.
  const garmentKey = garment?.key ?? null
  useEffect(() => {
    const client = clientRef.current
    const next = garmentRef.current
    if (!client || !next || appliedKeyRef.current === next.key) return
    appliedKeyRef.current = next.key
    client
      .set({ prompt: next.prompt, enhance: next.enhance, ...(next.image ? { image: next.image } : {}) })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not switch garment'))
  }, [garmentKey, status])

  return { status, error, remoteStream, seconds, active }
}
