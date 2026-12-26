import { useEffect, useState } from 'react'
import { Activity, ArrowDown, ArrowDownRight, ArrowRight, BarChart3, Cable, CircleHelp, Clock3, Globe2, Home, Laptop, Monitor, Network, ShieldCheck, Smartphone, Sparkles, TabletSmartphone, Zap } from 'lucide-react'
import { PacketInspector } from './components/PacketInspector'
import { DeviceSetupGuide } from './components/DeviceSetupGuide'
import { RequestTable } from './components/RequestTable'
import { TopToolbar } from './components/TopToolbar'
import type { CapturedRequest } from './types/traffic'
import { exportHar, importHar } from './utils/harParser'

type WorkspacePage = 'home' | 'feed' | 'devices' | 'setup'

function getPageFromHash(): WorkspacePage {
  const page = window.location.hash.slice(1)
  return page === 'feed' || page === 'devices' || page === 'setup' ? page : 'home'
}

function App() {
  const [requests, setRequests] = useState<CapturedRequest[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [activePage, setActivePage] = useState<WorkspacePage>(getPageFromHash)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const syncPage = () => setActivePage(getPageFromHash())
    window.addEventListener('hashchange', syncPage)
    return () => window.removeEventListener('hashchange', syncPage)
  }, [])

  function navigateTo(page: WorkspacePage) {
    if (window.location.hash === `#${page}`) setActivePage(page)
    else window.location.hash = page
  }

  const selectedRequest = requests.find((request) => request.id === selectedId) ?? null
  const clientsByIp = new Map<string, { ip: string; device: string; requestCount: number; lastSeen: string }>()
  for (const request of requests) {
    if (request.clientIp === 'Unknown') continue
    const client = clientsByIp.get(request.clientIp)
    if (client) {
      client.requestCount += 1
      if (request.device !== 'Unknown') client.device = request.device
      if (request.timestamp > client.lastSeen) client.lastSeen = request.timestamp
    } else {
      clientsByIp.set(request.clientIp, { ip: request.clientIp, device: request.device, requestCount: 1, lastSeen: request.timestamp })
    }
  }
  const observedClients = [...clientsByIp.values()]
  const observedPlatforms = [...new Set(requests.map((request) => request.device).filter((device) => device !== 'Unknown'))]

  function addPacket(packet: CapturedRequest) {
    if (paused) return
    setRequests((current) => [packet, ...current])
    setSelectedId(packet.id)
  }

  async function handleImport(file: File) {
    try {
      const imported = await importHar(file)
      setRequests((current) => [...imported, ...current])
      setSelectedId(imported[0]?.id ?? selectedId)
      setNotice(`Imported ${imported.length} request${imported.length === 1 ? '' : 's'} from ${file.name}`)
    } catch (error) {
      setNotice(error instanceof Error ? `HAR import failed: ${error.message}` : 'HAR import failed.')
    }
    window.setTimeout(() => setNotice(''), 4500)
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(exportHar(requests), null, 2)], { type: 'application/json' })
    const href = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.download = `packetlens-${new Date().toISOString().replaceAll(':', '-')}.har`
    anchor.click()
    URL.revokeObjectURL(href)
  }

  function clearLogs() {
    setRequests([])
    setSelectedId(null)
    setNotice('Request log cleared.')
    window.setTimeout(() => setNotice(''), 2800)
  }

  return <div className="app-shell">
    <TopToolbar paused={paused} onPausedChange={setPaused} onPacket={addPacket} onImport={handleImport} onExport={handleExport} onClear={clearLogs} onOpenSetup={() => navigateTo('setup')} />
    <nav className="app-navigation" aria-label="Main navigation">
      <a href="#home" aria-current={activePage === 'home' ? 'page' : undefined} className={activePage === 'home' ? 'active' : ''}><Home size={16} />Home</a>
      <a href="#feed" aria-current={activePage === 'feed' ? 'page' : undefined} className={activePage === 'feed' ? 'active' : ''}><Activity size={16} />Request feed</a>
      <a href="#devices" aria-current={activePage === 'devices' ? 'page' : undefined} className={activePage === 'devices' ? 'active' : ''}><Monitor size={16} />Connected devices <span className="navigation-count">{observedClients.length}</span></a>
      <a href="#setup" aria-current={activePage === 'setup' ? 'page' : undefined} className={activePage === 'setup' ? 'active' : ''}><Cable size={16} />Setup steps</a>
    </nav>
    <main className="workspace">
      {activePage === 'home' && <section className="hero-banner">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" />LIVE NETWORK VISIBILITY</div>
          <h1>Every request.<br /><span className="hero-title-accent">In clear view.</span></h1>
          <p>One calm workspace to inspect network traffic from phones, tablets, desktops, and web apps.</p>
          <div className="hero-actions"><button className="hero-primary" onClick={() => navigateTo('setup')}><Cable size={17} />Connect a device<ArrowRight size={16} /></button><button className="hero-secondary" onClick={() => navigateTo('feed')}>Explore the workspace<ArrowDown size={15} /></button></div>
          <div className="hero-assurance"><ShieldCheck size={15} />Starts with a clean feed. Your traffic stays on your machine.</div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-outer" /><div className="hero-orbit hero-orbit-inner" />
          <div className="hero-connector connector-one" /><div className="hero-connector connector-two" /><div className="hero-connector connector-three" />
          <div className="hero-core"><div className="hero-core-icon"><Activity size={28} /></div><strong>PacketLens</strong><span>UNIVERSAL INSPECTOR</span></div>
          <div className="hero-device hero-device-phone"><Network size={21} /><span>Universal</span></div>
          <div className="hero-device hero-device-laptop"><Laptop size={21} /><span>Desktop</span></div>
          <div className="hero-device hero-device-web"><Globe2 size={21} /><span>Web</span></div>
          <div className="hero-float-tag"><Sparkles size={13} />One clear view</div>
          <div className="hero-float-node"><Network size={17} /></div>
          <div className="hero-device hero-device-tablet"><TabletSmartphone size={19} /><span>Tablet</span></div>
        </div>
      </section>}
      {activePage === 'home' && <div className="stats-row">
        <div className="stat-card"><div className="stat-card-top"><span>TOTAL REQUESTS</span><div className="stat-icon purple"><Activity size={15} /></div></div><div className="stat-main">{requests.length}<span className="stat-change">{requests.length ? 'captured' : 'waiting'}</span></div><div className="stat-foot">Requests in this capture session</div></div>
        <div className="stat-card"><div className="stat-card-top"><span>ERROR RATE</span><div className="stat-icon red"><BarChart3 size={15} /></div></div><div className="stat-main">{requests.length ? `${((requests.filter((request) => request.status >= 400).length / requests.length) * 100).toFixed(1)}%` : '—'}<span className="stat-change bad"><ArrowDownRight size={12} />4xx / 5xx</span></div><div className="stat-foot">Requests returning an error</div></div>
        <div className="stat-card"><div className="stat-card-top"><span>AVG. LATENCY</span><div className="stat-icon amber"><Clock3 size={15} /></div></div><div className="stat-main">{requests.length ? Math.round(requests.reduce((total, request) => total + request.latencyMs, 0) / requests.length) : '—'}{requests.length > 0 && <small>ms</small>}<span className="stat-change good"><Zap size={11} />Response time</span></div><div className="stat-foot">Mean server response time</div></div>
        <div className="stat-card secure-card"><div className="stat-card-top"><span>OBSERVED CLIENTS</span><div className="stat-icon green"><Smartphone size={15} /></div></div><div className="stat-main">{observedClients.length}<span className="stat-change good">{observedPlatforms.length ? observedPlatforms.join(' · ') : 'No clients yet'}</span></div><div className="stat-foot">Distinct proxied client IPs in this session</div></div>
      </div>}
      {notice && <div className={`toast ${notice.includes('failed') ? 'toast-error' : ''}`}>{notice}</div>}
      {activePage !== 'home' && <header className="page-heading">
        <div className="eyebrow"><span className="eyebrow-line" />PACKETLENS WORKSPACE</div>
        <h1>{activePage === 'feed' ? 'Request feed' : activePage === 'devices' ? 'Connected devices' : 'Setup steps'}</h1>
        <p>{activePage === 'feed' ? 'Inspect captured requests, payloads, headers, and timing.' : activePage === 'devices' ? 'Review the clients observed in this capture session.' : 'Configure the proxy for the devices and platforms you want to inspect.'}</p>
      </header>}
      {activePage === 'feed' && <section className="main-grid">
        <RequestTable requests={requests} selectedId={selectedRequest?.id ?? null} onSelect={(request) => setSelectedId(request?.id ?? null)} />
        <PacketInspector request={selectedRequest} />
      </section>}
      {activePage === 'devices' && <section className="devices-page">
        <div className="devices-heading"><div><div className="devices-overline">CLIENTS SEEN IN THIS SESSION</div><p>Devices appear here after their proxied traffic reaches PacketLens.</p></div><button className="hero-primary" onClick={() => navigateTo('setup')}><Cable size={16} />Setup a device<ArrowRight size={15} /></button></div>
        {observedClients.length > 0 ? <div className="device-cards">{observedClients.map((client) => <article className="device-card" key={client.ip}>
          <div className="device-card-icon">{client.device === 'Android' || client.device === 'iOS' || client.device === 'iPadOS' ? <Smartphone size={19} /> : client.device === 'Unknown' ? <Network size={19} /> : <Laptop size={19} />}</div>
          <div className="device-card-info"><h3>{client.device === 'Unknown' ? 'Unknown device' : client.device}</h3><code>{client.ip}</code></div>
          <div className="device-card-meta"><strong>{client.requestCount}</strong><span>requests</span></div>
          <div className="device-card-lastseen"><span>LAST SEEN</span><time dateTime={client.lastSeen}>{new Date(client.lastSeen).toLocaleString()}</time></div>
        </article>)}</div> : <div className="devices-empty"><div className="devices-empty-icon"><Network size={23} /></div><h3>No devices observed yet</h3><p>Connect a phone, tablet, or computer through the proxy. Once it sends traffic, PacketLens will list it here.</p><button className="button" onClick={() => navigateTo('setup')}><Cable size={14} />View setup steps</button></div>}
      </section>}
      {activePage === 'setup' && <DeviceSetupGuide />}
      <footer className="workspace-footer"><span><span className="footer-dot" />All traffic is captured locally on your machine</span><span>PacketLens <span className="footer-separator">/</span> Universal Inspector <span className="footer-separator">/</span> v1.0 <CircleHelp size={13} /></span></footer>
    </main>
  </div>
}

export default App
