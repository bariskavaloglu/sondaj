import { useEffect, useRef, useState, useCallback } from 'react'

export type WsStatus = 'connecting' | 'connected' | 'disconnected'

export function useWebSocket(url: string, onMessage: (data: unknown) => void) {
  const ws = useRef<WebSocket | null>(null)
  const [status, setStatus] = useState<WsStatus>('connecting')
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const connect = useCallback(() => {
    try {
      ws.current = new WebSocket(url)
      setStatus('connecting')

      ws.current.onopen = () => setStatus('connected')

      ws.current.onmessage = (e) => {
        try { onMessage(JSON.parse(e.data)) } catch {}
      }

      ws.current.onclose = () => {
        setStatus('disconnected')
        reconnectTimer.current = setTimeout(connect, 3000)
      }

      ws.current.onerror = () => {
        ws.current?.close()
      }
    } catch {
      setStatus('disconnected')
      reconnectTimer.current = setTimeout(connect, 3000)
    }
  }, [url, onMessage])

  useEffect(() => {
    connect()
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      ws.current?.close()
    }
  }, [connect])

  return { status }
}
