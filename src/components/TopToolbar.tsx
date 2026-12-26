import { useRef, useState } from 'react'
import { Activity, Cable, Download, FileUp, Pause, Play, Trash2, Wifi, X } from 'lucide-react'
import type { CapturedRequest, HeaderMap, HttpMethod } from '../types/traffic'
import { getDeviceInfo } from '../utils/deviceInfo'

interface Props {
  paused: boolean
  onPausedChange: (paused: boolean) => void
  onPacket: (packet: CapturedRequest) => void
  onImport: (file: File) => void
  onExport: () => void
  onClear: () => void
  onOpenSetup: () => void
}

function normalizePacket(value: unknown): CapturedRequest {
  if (!value || typeof value !== 'object') throw new Error('Packet event must be a JSON object.')
  const input = value as Record<string, unknown>
  const url = new URL(String(input.url ?? ''))
  const methodValue = String(input.method ?? 'GET').toUpperCase()
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].includes(methodValue)) {
    throw new Error(`Unsupported HTTP method: ${methodValue}`)
  }
  const method = methodValue as HttpMethod
  const status = Number(input.status ?? 0)
  const headers = (source: unknown): HeaderMap => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
    return Object.fromEntries(Object.entries(source).map(([key, item]) => [key.toLowerCase(), String(item)]))
  }
  const agent = headers(input.requestHeaders)['user-agent'] ?? 'Unknown'
  const { platform: device } = getDeviceInfo(agent)
  const latencyMs = Number(input.latencyMs ?? 0)
  const sizeBytes = Number(input.sizeBytes ?? 0)
  if (!Number.isInteger(status) || status < 0 || status > 599 || !Number.isFinite(latencyMs) || latencyMs < 0 || !Number.isFinite(sizeBytes) || sizeBytes < 0) {
    throw new Error('Packet status, size, and latency must be valid non-negative numbers.')
  }
  return {
    id: String(input.id ?? crypto.randomUUID()),
    timestamp: String(input.timestamp ?? new Date().toISOString()),
    method,
    url: url.toString(),
    domain: String(input.domain ?? url.hostname),
    path: String(input.path ?? `${url.pathname}${url.search}`),
    status,
    statusText: String(input.statusText ?? ''),
    requestHeaders: headers(input.requestHeaders),
    responseHeaders: headers(input.responseHeaders),
    requestBody: typeof input.requestBody === 'string' ? input.requestBody : JSON.stringify(input.requestBody ?? ''),
    responseBody: typeof input.responseBody === 'string' ? input.responseBody : JSON.stringify(input.responseBody ?? ''),
    sizeBytes,
    latencyMs,
    clientIp: String(input.clientIp ?? 'Unknown'),
    userAgent: agent,
    device,
    timings: { startedAt: String(input.timestamp ?? new Date().toISOString()), latencyMs },
  }
}

export function TopToolbar(props: Props) {
  const [socketUrl, setSocketUrl] = useState('ws://localhost:8765')
  const [connected, setConnected] = useState(false)
  const [socketError, setSocketError] = useState('')
  const socketRef = useRef<WebSocket | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function toggleConnection() {
    if (socketRef.current && socketRef.current.readyState < WebSocket.CLOSING) {
      socketRef.current.close()
      socketRef.current = null
      setConnected(false)
      return
    }
    setSocketError('')
    try {
      const socket = new WebSocket(socketUrl)
      socketRef.current = socket
      socket.onopen = () => setConnected(true)
      socket.onclose = () => { setConnected(false); socketRef.current = null }
      socket.onerror = () => { setSocketError('Could not reach the bridge. Check the URL and that mitmdump is running.'); setConnected(false) }
      socket.onmessage = (event) => {
        try {
          const data: unknown = JSON.parse(String(event.data))
          props.onPacket(normalizePacket(data))
        } catch (error) {
          setSocketError(error instanceof Error ? `Invalid packet: ${error.message}` : 'Invalid packet received.')
        }
      }
    } catch (error) {
      setSocketError(error instanceof Error ? error.message : 'Invalid WebSocket URL.')
    }
  }

  return (
    <header className="topbar">
      <div className="brand-lockup">
        <div className="brand-icon"><Activity size={19} strokeWidth={2.4} /></div>
        <div><div className="brand-name">PacketLens <span>Mobile Inspector</span></div><div className="brand-caption">NETWORK TRAFFIC WORKSPACE</div></div>
      </div>
      <div className="bridge-controls">
        <div className={`connection-pill ${connected ? 'connected' : ''}`}><span className="connection-dot" />{connected ? 'Connected' : 'Bridge offline'}</div>
        <div className="bridge-url"><Wifi size={14} /><input aria-label="WebSocket bridge URL" value={socketUrl} onChange={(event) => setSocketUrl(event.target.value)} disabled={connected} /><button className={`connect-button ${connected ? 'disconnect' : ''}`} onClick={toggleConnection}>{connected ? 'Disconnect' : 'Connect'}</button></div>
        {socketError && <div className="socket-error"><X size={12} />{socketError}</div>}
      </div>
      <div className="toolbar-actions">
        <button className={`button ${props.paused ? 'button-amber' : ''}`} onClick={() => props.onPausedChange(!props.paused)}>{props.paused ? <Play size={14} /> : <Pause size={14} />}{props.paused ? 'Resume' : 'Pause'}<span className="button-optional"> stream</span></button>
        <button className="button icon-button" aria-label="Import HAR" title="Import HAR file" onClick={() => fileRef.current?.click()}><FileUp size={15} /></button>
        <input ref={fileRef} hidden type="file" accept=".har,application/json" onChange={(event) => { const file = event.target.files?.[0]; if (file) props.onImport(file); event.currentTarget.value = '' }} />
        <button className="button icon-button" aria-label="Export HAR" title="Export HAR file" onClick={props.onExport}><Download size={15} /></button>
        <button className="button icon-button clear-button" aria-label="Clear logs" title="Clear logs" onClick={props.onClear}><Trash2 size={15} /></button>
        <button className="button setup-button" onClick={props.onOpenSetup}><Cable size={15} />Connect Phone Setup</button>
      </div>
    </header>
  )
}
