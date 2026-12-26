import { useMemo, useState } from 'react'
import { AlertCircle, Braces, Check, ChevronDown, ChevronRight, Code2, Copy, FileCode2, Fingerprint, Globe2, LoaderCircle, Search, Sparkles, Timer, WandSparkles, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import type { CapturedRequest } from '../types/traffic'
import { generateCurl, generateFetch } from '../utils/codeGenerator'
import { getDeviceInfo } from '../utils/deviceInfo'

interface Props { request: CapturedRequest | null }
type Tab = 'Headers' | 'Request Payload' | 'Response Body' | 'cURL / Code' | 'Local AI Debugger'

const tabs: Array<{ name: Tab; icon: typeof Code2 }> = [
  { name: 'Headers', icon: Fingerprint },
  { name: 'Request Payload', icon: Braces },
  { name: 'Response Body', icon: FileCode2 },
  { name: 'cURL / Code', icon: Code2 },
  { name: 'Local AI Debugger', icon: Sparkles },
]

function pretty(value: string) {
  try { return JSON.stringify(JSON.parse(value), null, 2) } catch { return value || 'No content' }
}

function parseJson(value: string): { parsed: unknown; valid: boolean } {
  try { return { parsed: JSON.parse(value), valid: true } } catch { return { parsed: null, valid: false } }
}

function JsonCode({ value }: { value: string }) {
  const tokens = /("(?:\\.|[^"\\])*"\s*:)|("(?:\\.|[^"\\])*")|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g
  const fragments: React.ReactNode[] = []
  let cursor = 0
  for (const match of value.matchAll(tokens)) {
    const index = match.index ?? 0
    if (index > cursor) fragments.push(value.slice(cursor, index))
    const token = match[0]
    const className = match[1] ? 'json-key' : match[2] ? 'json-string' : match[3] ? 'json-number' : 'json-boolean'
    fragments.push(<span className={className} key={index}>{token}</span>)
    cursor = index + token.length
  }
  if (cursor < value.length) fragments.push(value.slice(cursor))
  return <pre className="code-viewer">{fragments}</pre>
}

function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return <button className="copy-button" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copied' : label}</button>
}

function HeaderTable({ title, headers, filter }: { title: string; headers: Record<string, string>; filter: string }) {
  const list = Object.entries(headers).filter(([key, value]) => `${key} ${value}`.toLowerCase().includes(filter.toLowerCase()))
  return <div className="headers-block"><div className="subsection-title">{title}<span>{list.length} headers</span></div>{list.length ? <div className="key-value-table">{list.map(([key, value]) => <div className="key-value-row" key={key}><code>{key}</code><span>{value}</span></div>)}</div> : <div className="muted-empty">No matching headers</div>}</div>
}

function JsonTree({ value }: { value: unknown }) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  function render(item: unknown, depth = 0, key = 'root'): React.ReactNode {
    if (item && typeof item === 'object') {
      const entries = Object.entries(item)
      const isArray = Array.isArray(item)
      const closed = collapsed[key]
      return <div className="json-node" style={{ marginLeft: depth ? 15 : 0 }}>
        <button className="json-toggle" onClick={() => setCollapsed((state) => ({ ...state, [key]: !state[key] }))}>{closed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}<span className="json-bracket">{isArray ? '[' : '{'}</span><span className="json-count">{entries.length} {isArray ? 'items' : 'keys'}</span>{closed && <span className="json-bracket">{isArray ? ']' : '}'}</span>}</button>
        {!closed && <div className="json-children">{entries.map(([childKey, child], index) => <div className="json-entry" key={`${key}.${childKey}`}><span className="json-key">{isArray ? index : childKey}</span><span className="json-colon">:</span>{render(child, depth + 1, `${key}.${childKey}`)}{index < entries.length - 1 && <span className="json-comma">,</span>}</div>)}<span className="json-bracket">{isArray ? ']' : '}'}</span></div>}
      </div>
    }
    return <span className={`json-value json-${typeof item}`}>{typeof item === 'string' ? JSON.stringify(item) : String(item)}</span>
  }
  return <div className="json-tree">{render(value)}</div>
}

export function PacketInspector({ request }: Props) {
  const [tab, setTab] = useState<Tab>('Headers')
  const [headerFilter, setHeaderFilter] = useState('')
  const [rawRequest, setRawRequest] = useState(false)
  const [rawResponse, setRawResponse] = useState(false)
  const [aiEndpoint, setAiEndpoint] = useState('http://localhost:11434')
  const [aiModel, setAiModel] = useState('qwen2.5-coder:7b')
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiError, setAiError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  const queryParams = useMemo(() => request ? [...new URL(request.url).searchParams] : [], [request])

  async function askAi(mode: 'diagnose' | 'types') {
    if (!request) return
    setAiLoading(true); setAiError(''); setAiAnswer('')
    const prompt = mode === 'diagnose'
      ? `Analyze this mobile API request and response. Explain errors and payload semantics; suggest concrete debugging steps.\n\n${JSON.stringify({ request: { method: request.method, url: request.url, headers: request.requestHeaders, body: request.requestBody }, response: { status: request.status, headers: request.responseHeaders, body: request.responseBody } }, null, 2)}`
      : `Generate TypeScript interfaces for the JSON payloads below. Name the interfaces clearly and explain optional fields.\n\nRequest body:\n${request.requestBody}\n\nResponse body:\n${request.responseBody}`
    try {
      const base = aiEndpoint.replace(/\/+$/, '')
      const response = await fetch(`${base}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: aiModel, prompt, stream: false }),
      })
      if (!response.ok) throw new Error(`Ollama returned ${response.status} ${response.statusText}.`)
      const data: unknown = await response.json()
      if (!data || typeof data !== 'object' || !('response' in data) || typeof data.response !== 'string') throw new Error('Ollama response did not contain generated text.')
      setAiAnswer(data.response)
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Ollama request failed.')
    } finally {
      setAiLoading(false)
    }
  }

  if (!request) return <aside className="inspector-panel inspector-empty"><div className="empty-inspector-icon"><Globe2 size={22} /></div><h3>Select a request</h3><p>Choose a captured request to inspect its headers, payloads and timing details.</p><div className="empty-shortcut"><span>START</span> Connect the bridge or import a HAR file</div></aside>

  const requestPretty = pretty(request.requestBody)
  const responseJson = parseJson(request.responseBody)
  const deviceInfo = getDeviceInfo(request.userAgent)
  return <aside className="inspector-panel">
    <div className="inspector-titlebar"><div><div className="inspector-overline"><span className="inspector-dot" />REQUEST INSPECTOR</div><h2>Packet details</h2></div><span className="id-tag">#{request.id.slice(-8)}</span></div>
    <div className="request-summary">
      <div className="summary-topline"><span className={`method-badge method-${request.method.toLowerCase()}`}>{request.method}</span><span className={`status-badge status-${Math.floor(request.status / 100)}`}>{request.status} {request.statusText}</span></div>
      <div className="summary-url" title={request.url}>{request.url}</div>
      <div className="summary-meta"><span><Globe2 size={12} />{request.device} {deviceInfo.formFactor} · {request.clientIp}</span><span><Timer size={12} />{request.latencyMs} ms</span><span><Braces size={12} />{(request.sizeBytes / 1024).toFixed(2)} KB</span></div>
      <div className="summary-agent"><span>USER-AGENT</span><code title={request.userAgent}>{request.userAgent}</code></div>
    </div>
    <div className="inspector-tabs">{tabs.map(({ name, icon: Icon }) => <button key={name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}><Icon size={13} /><span>{name}</span></button>)}</div>
    <div className="inspector-content">
      {tab === 'Headers' && <><div className="content-tools"><label className="compact-search"><SearchIcon /><input placeholder="Filter headers…" value={headerFilter} onChange={(event) => setHeaderFilter(event.target.value)} /></label><CopyButton value={JSON.stringify({ request: request.requestHeaders, response: request.responseHeaders }, null, 2)} /></div><HeaderTable title="Request Headers" headers={request.requestHeaders} filter={headerFilter} /><HeaderTable title="Response Headers" headers={request.responseHeaders} filter={headerFilter} /></>}
      {tab === 'Request Payload' && <><div className="content-tools"><div className="toggle-segment"><button className={!rawRequest ? 'active' : ''} onClick={() => setRawRequest(false)}>Formatted</button><button className={rawRequest ? 'active' : ''} onClick={() => setRawRequest(true)}>Raw</button></div><CopyButton value={request.requestBody} label="Copy payload" /></div>{request.requestBody ? rawRequest ? <pre className="code-viewer">{request.requestBody}</pre> : <JsonCode value={requestPretty} /> : <div className="muted-empty">This request has no payload.</div>}{queryParams.length > 0 && <div className="headers-block query-block"><div className="subsection-title">Query Parameters<span>{queryParams.length} params</span></div><div className="key-value-table">{queryParams.map(([key, value], index) => <div className="key-value-row" key={`${key}-${index}`}><code>{key}</code><span>{value}</span></div>)}</div></div>}</>}
      {tab === 'Response Body' && <><div className="content-tools"><div className="toggle-segment"><button className={!rawResponse ? 'active' : ''} onClick={() => setRawResponse(false)}>Tree</button><button className={rawResponse ? 'active' : ''} onClick={() => setRawResponse(true)}>Raw</button></div><CopyButton value={request.responseBody} label="Copy response" /></div>{request.responseBody ? rawResponse ? <pre className="code-viewer">{request.responseBody}</pre> : responseJson.valid ? <JsonTree value={responseJson.parsed} /> : <div className="code-viewer">{request.responseBody}</div> : <div className="muted-empty">This response has no body.</div>}</>}
      {tab === 'cURL / Code' && <><div className="code-section"><div className="code-section-title"><span><span className="terminal-mark">$</span> cURL</span><CopyButton value={generateCurl(request)} /></div><pre className="code-viewer">{generateCurl(request)}</pre></div><div className="code-section"><div className="code-section-title"><span><Code2 size={13} /> JavaScript fetch()</span><CopyButton value={generateFetch(request)} /></div><pre className="code-viewer">{generateFetch(request)}</pre></div></>}
      {tab === 'Local AI Debugger' && <><div className="ai-intro"><div className="ai-icon"><WandSparkles size={16} /></div><div><strong>Local AI Debugger</strong><p>Analyze privately with your local Ollama model.</p></div><span className="local-tag">LOCAL</span></div><label className="field-label">OLLAMA ENDPOINT<input className="text-field" value={aiEndpoint} onChange={(event) => setAiEndpoint(event.target.value)} /></label><label className="field-label">MODEL NAME<input className="text-field" value={aiModel} onChange={(event) => setAiModel(event.target.value)} /></label><button className="ai-action" disabled={aiLoading} onClick={() => askAi('diagnose')}>{aiLoading ? <LoaderCircle className="spin" size={14} /> : <Sparkles size={14} />}Diagnose Error &amp; Explain Payload</button><button className="ai-action secondary" disabled={aiLoading} onClick={() => askAi('types')}><Braces size={14} />Generate TypeScript Interfaces</button>{aiError && <div className="ai-error"><AlertCircle size={14} />{aiError}</div>}{aiAnswer && <div className="ai-answer"><div className="subsection-title">MODEL RESPONSE<CopyButton value={aiAnswer} /></div><div className="markdown-response"><ReactMarkdown>{aiAnswer}</ReactMarkdown></div></div>}<p className="privacy-note"><X size={12} />Request data is sent only to the configured local Ollama endpoint.</p></>}
    </div>
  </aside>
}

function SearchIcon() { return <Search size={13} /> }
