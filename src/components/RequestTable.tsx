import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, Monitor, Search, Smartphone } from 'lucide-react'
import type { CapturedRequest, HttpMethod } from '../types/traffic'

interface Props {
  requests: CapturedRequest[]
  selectedId: string | null
  onSelect: (request: CapturedRequest | null) => void
}

const methods: Array<'ALL' | HttpMethod> = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const statuses = ['ALL', '2xx', '3xx', '4xx', '5xx'] as const

function formatTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + `.${String(date.getMilliseconds()).padStart(3, '0')}`
}

export function RequestTable({ requests, selectedId, onSelect }: Props) {
  const [methodFilter, setMethodFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [query, setQuery] = useState('')
  const [sortNewest, setSortNewest] = useState(true)
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])
  const filtered = useMemo(() => requests
    .filter((request) => methodFilter === 'ALL' || request.method === methodFilter)
    .filter((request) => statusFilter === 'ALL' || `${Math.floor(request.status / 100)}xx` === statusFilter)
    .filter((request) => `${request.domain} ${request.path} ${request.requestBody} ${request.responseBody}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sortNewest ? b.timestamp.localeCompare(a.timestamp) : a.timestamp.localeCompare(b.timestamp)), [requests, methodFilter, statusFilter, query, sortNewest])
  const platforms = [...new Set(requests.map((request) => request.device).filter((device) => device !== 'Unknown'))]
  useEffect(() => {
    if (!filtered.some((request) => request.id === selectedId)) onSelect(filtered[0] ?? null)
  }, [filtered, selectedId, onSelect])

  return (
    <section className="traffic-panel">
      <div className="panel-heading">
        <div><h2>Request feed</h2><span className="request-count">{filtered.length} <span>of {requests.length} requests</span></span></div>
        <div className="live-label"><span className="live-dot" /> TRAFFIC FEED</div>
      </div>
      <div className="filter-area">
        <div className="filter-line"><span className="filter-label">METHOD</span><div className="filter-pills">{methods.map((method) => <button key={method} className={`filter-pill ${methodFilter === method ? 'active' : ''}`} onClick={() => setMethodFilter(method)}>{method}</button>)}</div></div>
        <div className="filter-line"><span className="filter-label">STATUS</span><div className="filter-pills">{statuses.map((status) => <button key={status} className={`filter-pill ${statusFilter === status ? 'active' : ''} status-filter-${status}`} onClick={() => setStatusFilter(status)}>{status}</button>)}</div></div>
        <label className="search-box"><Search size={15} /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search domain, path, request or response…" /><kbd>⌘ K</kbd></label>
      </div>
      <div className="table-scroll">
        <table className="request-table">
          <thead><tr><th>STATUS</th><th>METHOD</th><th>DEVICE / CLIENT</th><th>DOMAIN</th><th>ENDPOINT PATH</th><th>CONTENT-TYPE</th><th>SIZE</th><th>LATENCY</th><th><button className="sort-button" onClick={() => setSortNewest(!sortNewest)}>TIME <ArrowDownUp size={11} /></button></th></tr></thead>
          <tbody>
            {filtered.map((request) => (
              <tr key={request.id} className={selectedId === request.id ? 'selected-row' : ''} onClick={() => onSelect(request)}>
                <td data-label="Status"><span className={`status-badge status-${Math.floor(request.status / 100)}`}>{request.status || '—'}</span></td>
                <td data-label="Method"><span className={`method-badge method-${request.method.toLowerCase()}`}>{request.method}</span></td>
                <td data-label="Device / client"><div className="device-cell"><span className={`device-platform device-${request.device.toLowerCase()}`}>{request.device}</span><code>{request.clientIp}</code></div></td>
                <td data-label="Domain" className="domain-cell">{request.domain}</td>
                <td data-label="Endpoint path" className="path-cell" title={request.path}>{request.path}</td>
                <td data-label="Content type" className="type-cell" title={request.requestHeaders['content-type'] ?? request.responseHeaders['content-type'] ?? '—'}>{(request.requestHeaders['content-type'] ?? request.responseHeaders['content-type'] ?? '—').split(';')[0]}</td>
                <td data-label="Size" className="numeric-cell">{(request.sizeBytes / 1024).toFixed(request.sizeBytes < 1024 ? 2 : 1)} <span>KB</span></td>
                <td data-label="Latency" className={`numeric-cell latency ${request.latencyMs > 1000 ? 'slow' : ''}`}>{request.latencyMs}<span> ms</span></td>
                <td data-label="Timestamp" className="time-cell">{formatTime(request.timestamp)}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td className="empty-table" colSpan={9}><Search size={18} /><span>{requests.length ? 'No requests match these filters.' : 'No traffic yet. Connect the bridge or import a HAR file.'}</span></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span><span className="footer-dot" />{requests.length ? `${requests.length} requests captured` : 'Waiting for traffic'}</span><span><Monitor size={12} />{platforms.length ? platforms.join(' · ') : 'No identified devices'} <Smartphone size={12} />{new Set(requests.map((request) => request.clientIp).filter((ip) => ip !== 'Unknown')).size} clients</span></div>
    </section>
  )
}
