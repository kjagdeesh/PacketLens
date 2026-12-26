import { useState } from 'react'
import { AlertTriangle, Check, Copy, Download, ExternalLink, FileCode2, Laptop, Monitor, Smartphone, TabletSmartphone, Wifi, X } from 'lucide-react'
import bridgeScript from '../../bridge.py?raw'

interface Props { open: boolean; onClose: () => void }
type SetupTab = 'bridge' | 'android' | 'ios' | 'desktop'

function CopySnippet({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return <button className="snippet-copy" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1400) }}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : label}</button>
}

const pythonKeywords = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '))
const pythonBuiltins = new Set('abs all any bool bytes dict enumerate float int isinstance len list map max min open print range set str sum super tuple type zip'.split(' '))
const pythonTokens = /#[^\n]*|(?:[rubfRUBF]{0,2})"""[\s\S]*?"""|(?:[rubfRUBF]{0,2})'''[\s\S]*?'''|(?:[rubfRUBF]{0,2})"(?:\\.|[^"\\])*"|(?:[rubfRUBF]{0,2})'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g
const shellCommands = new Set(['winget', 'pip', 'mitmdump', 'ipconfig', 'ifconfig', 'ip', 'Set-Location', 'Copy-Item'])
const shellVerbs = new Set(['install', 'uninstall', 'addr'])
const shellTokens = /\s+|--?[A-Za-z][\w-]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\$[A-Za-z_]\w*|%[^%]+%|\\\.[^ \t]+|\b(?:winget|install|uninstall|pip|mitmdump|ipconfig|ifconfig|ip|addr|Set-Location|Copy-Item)\b|\b\d+(?:\.\d+)*\b|[A-Za-z_][\w.-]*/g

function highlightPython(source: string) {
  const parts = []
  let position = 0
  for (const match of source.matchAll(pythonTokens)) {
    const token = match[0]
    const index = match.index ?? 0
    if (index > position) parts.push(source.slice(position, index))
    let className = ''
    if (token.startsWith('#')) className = 'python-comment'
    else if (/^(?:[rubfRUBF]{0,2})["']/.test(token)) className = 'python-string'
    else if (/^\d/.test(token)) className = 'python-number'
    else if (pythonKeywords.has(token)) className = 'python-keyword'
    else if (pythonBuiltins.has(token)) className = 'python-builtin'
    else if (/\b(?:def|class)\s+$/.test(source.slice(Math.max(0, index - 20), index))) className = 'python-definition'
    parts.push(className ? <span className={className} key={index}>{token}</span> : token)
    position = index + token.length
  }
  if (position < source.length) parts.push(source.slice(position))
  return parts
}

function highlightShell(source: string) {
  const parts = []
  let position = 0
  for (const match of source.matchAll(shellTokens)) {
    const token = match[0]
    const index = match.index ?? 0
    if (index > position) parts.push(source.slice(position, index))
    let className = ''
    if (/^(?:".*"|'.*')$/.test(token) || token.startsWith('$') || token.startsWith('%') || token.startsWith('.\\')) className = 'shell-string'
    else if (token.startsWith('-')) className = 'shell-flag'
    else if (/^\d/.test(token)) className = 'shell-number'
    else if (shellCommands.has(token)) className = 'shell-command-name'
    else if (shellVerbs.has(token)) className = 'shell-keyword'
    else if (/^[A-Za-z_][\w.-]*$/.test(token)) className = 'shell-argument'
    parts.push(className ? <span className={className} key={index}>{token}</span> : token)
    position = index + token.length
  }
  if (position < source.length) parts.push(source.slice(position))
  return parts
}

const androidSteps = [
  <>Connect your Android phone and PC to the <strong>same Wi-Fi network</strong>.</>,
  <>Open <strong>Settings → Wi-Fi</strong>. Tap the gear icon on your active network, then <strong>Edit → Advanced Options</strong>.</>,
  <>Change Proxy to <strong>Manual</strong>. Enter your PC's IPv4 address as Proxy hostname and <code>8080</code> as the Proxy port. Tap Save.</>,
  <>Open Chrome and navigate to <a href="http://mitm.it" target="_blank" rel="noreferrer">http://mitm.it <ExternalLink size={11} /></a>. Tap Android to download <code>mitmproxy-ca-cert.cer</code>.</>,
  <>Go to <strong>Settings → Security &amp; privacy → More security settings → Encryption &amp; credentials → Install a certificate → CA certificate → Install anyway</strong> and select the downloaded file.</>,
]
const iosSteps = [
  <>Connect your iPhone and PC to the <strong>same Wi-Fi network</strong>.</>,
  <>Open <strong>Settings → Wi-Fi</strong>. Tap the <code>(i)</code> next to your connected network.</>,
  <>Scroll to <strong>Configure Proxy → Manual</strong>. Enter your PC's IPv4 address as Server and <code>8080</code> as Port, then tap Save.</>,
  <>Open Safari and go to <a href="http://mitm.it" target="_blank" rel="noreferrer">http://mitm.it <ExternalLink size={11} /></a>. Tap Apple, then Allow to download the configuration profile.</>,
  <>Open <strong>Settings → General → VPN &amp; Device Management → mitmproxy → Install</strong>.</>,
  <>Open <strong>Settings → General → About → Certificate Trust Settings</strong> and enable full trust for mitmproxy.</>,
]

function ProxyPrerequisite() {
  return <div className="proxy-prerequisite"><Wifi size={15} /><div><strong>Start the proxy before downloading the certificate</strong><p>Keep this running on the proxy PC: <code>mitmdump -s bridge.py --listen-host 0.0.0.0 --listen-port 8080</code>. Set this device's proxy to that PC's local IPv4 address on port <code>8080</code>. <code>mitm.it</code> is served through that proxy; it will not load directly.</p></div></div>
}

export function PhoneSetupModal({ open, onClose }: Props) {
  const [tab, setTab] = useState<SetupTab>('bridge')
  if (!open) return null
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="setup-modal" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <div className="modal-header"><div className="modal-icon"><Smartphone size={18} /></div><div><h2 id="setup-title">Connect a device</h2><p>Configure each device's proxy; the router does not forward traffic automatically.</p></div><button className="modal-close" aria-label="Close setup" onClick={onClose}><X size={17} /></button></div>
      <div className="setup-tabs"><button className={tab === 'bridge' ? 'active' : ''} onClick={() => setTab('bridge')}><Laptop size={14} />PC Proxy &amp; Bridge</button><button className={tab === 'android' ? 'active' : ''} onClick={() => setTab('android')}><Smartphone size={14} />Android</button><button className={tab === 'ios' ? 'active' : ''} onClick={() => setTab('ios')}><TabletSmartphone size={14} />iPhone / iOS</button><button className={tab === 'desktop' ? 'active' : ''} onClick={() => setTab('desktop')}><Monitor size={14} />Windows / Mac / Linux</button></div>
      <div className="modal-content">
        {tab === 'bridge' && <div className="bridge-guide">
          <div className="guide-step"><div className="step-number">01</div><div className="step-main"><h3>Install mitmproxy</h3><p>The bridge uses Python's standard library, so it needs no separate Python package. After installation, open a new PowerShell window so <code>mitmdump</code> is available.</p><div className="snippet-block"><pre><code>{highlightShell('winget install --id mitmproxy.mitmproxy --exact --source winget')}</code></pre><CopySnippet text="winget install --id mitmproxy.mitmproxy --exact --source winget" /></div></div></div>
          <div className="guide-step"><div className="step-number">02</div><div className="step-main"><h3>Replace &amp; run bridge.py</h3><p>Download the current script or copy it into <code>Downloads\bridge.py</code>, replacing the old version. This standard-library script does not import <code>websockets</code> or require extra Python packages.</p><div className="snippet-block script-block"><div className="code-window-bar"><span className="code-file-label"><FileCode2 size={15} />bridge.py</span><div className="snippet-actions"><CopySnippet text={bridgeScript} label="Copy" /><a className="snippet-copy download-script" href={`data:text/x-python;charset=utf-8,${encodeURIComponent(bridgeScript)}`} download="bridge.py"><Download size={14} />Download .py</a></div></div><pre aria-label="Python bridge source code"><code>{bridgeScript.split('\n').map((line, index) => <span className="script-line" key={index}><span className="script-line-number" aria-hidden="true">{String(index + 1).padStart(2, ' ')}</span><span className="script-line-code">{highlightPython(line) || ' '}</span></span>)}</code></pre></div><div className="snippet-block run-command"><code>{highlightShell('mitmdump -s .\\bridge.py --listen-host 0.0.0.0 --listen-port 8080')}</code><CopySnippet text="mitmdump -s .\\bridge.py --listen-host 0.0.0.0 --listen-port 8080" /></div></div></div>
          <div className="guide-step"><div className="step-number">03</div><div className="step-main"><h3>Find your PC's local IP</h3><p>Use the Wi-Fi adapter's IPv4 address, usually starting with <code>192.168.</code></p><div className="command-grid"><div><span>WINDOWS</span><code>{highlightShell('ipconfig')}</code><CopySnippet text="ipconfig" /></div><div><span>MAC / LINUX</span><code>{highlightShell('ifconfig / ip addr')}</code><CopySnippet text="ifconfig\nip addr" /></div></div></div></div>
          <div className="guide-step"><div className="step-number">04</div><div className="step-main"><h3>Uninstall the bridge when finished</h3><p>Stop the running bridge with Ctrl+C first.</p><div className="snippet-block"><pre><code>{highlightShell('winget uninstall --id mitmproxy.mitmproxy --exact --source winget')}</code></pre><CopySnippet text="winget uninstall --id mitmproxy.mitmproxy --exact --source winget" /></div><p>Also restore each device's previous proxy setting and remove the mitmproxy CA certificate (and iOS profile) from its certificate or profile settings. Uninstalling mitmproxy does not remove certificates already trusted by devices.</p></div></div>
        </div>}
        {tab === 'android' && <div className="platform-guide"><div className="platform-summary"><div className="platform-art android-art"><Smartphone size={22} /></div><div><h3>Configure Android proxy</h3><p>Set your Wi-Fi proxy to the computer running mitmproxy.</p></div><span className="platform-label">ANDROID</span></div><ProxyPrerequisite /><ol className="numbered-steps">{androidSteps.map((step, index) => <li key={index}><span>{String(index + 1).padStart(2, '0')}</span><div>{step}</div></li>)}</ol><div className="warning-callout"><AlertTriangle size={16} /><div><strong>SSL certificate pinning</strong><p>Apps using certificate pinning may reject the proxy certificate. A debug build with pinning disabled or an emulator is required to inspect their decrypted payloads.</p></div></div></div>}
        {tab === 'ios' && <div className="platform-guide"><div className="platform-summary"><div className="platform-art ios-art"><TabletSmartphone size={22} /></div><div><h3>Configure iPhone proxy</h3><p>Install and explicitly trust the mitmproxy certificate on iOS.</p></div><span className="platform-label">IOS</span></div><ProxyPrerequisite /><ol className="numbered-steps">{iosSteps.map((step, index) => <li key={index}><span>{String(index + 1).padStart(2, '0')}</span><div>{step}</div></li>)}</ol><div className="warning-callout"><AlertTriangle size={16} /><div><strong>SSL certificate pinning</strong><p>Apps using certificate pinning may reject the proxy certificate. A debug build with pinning disabled or an emulator is required to inspect their decrypted payloads.</p></div></div></div>}
        {tab === 'desktop' && <div className="platform-guide"><div className="platform-summary"><div className="platform-art desktop-art"><Monitor size={22} /></div><div><h3>Configure a desktop proxy</h3><p>Use the system HTTP and HTTPS proxy settings for each computer.</p></div><span className="platform-label">DESKTOP</span></div><ProxyPrerequisite /><ol className="numbered-steps">
          <li><span>01</span><div>Connect the computer you want to inspect to the same network as the proxy PC.</div></li>
          <li><span>02</span><div><strong>Windows:</strong> Open Settings → Network &amp; internet → Proxy → Manual proxy setup. Enable Use a proxy server, enter the PC's local IPv4 address and port <code>8080</code>, then Save.</div></li>
          <li><span>03</span><div><strong>macOS:</strong> Open System Settings → Network → Wi-Fi → Details → Proxies. Set the PC's local IPv4 address and port <code>8080</code> for both Web Proxy (HTTP) and Secure Web Proxy (HTTPS).</div></li>
          <li><span>04</span><div><strong>Linux:</strong> Open Network Proxy in system settings, choose Manual, and set the HTTP and HTTPS proxy to the PC's local IPv4 address on port <code>8080</code>.</div></li>
          <li><span>05</span><div>Visit <a href="http://mitm.it" target="_blank" rel="noreferrer">http://mitm.it <ExternalLink size={11} /></a> through the proxy. Download and trust the certificate for that OS/browser.</div></li>
        </ol><div className="warning-callout"><AlertTriangle size={16} /><div><strong>Per-device limits</strong><p>This configures only applications that honor the system proxy. Apps that ignore proxies or use certificate pinning may not expose requests or HTTPS bodies. Android tablets and iPads use their respective mobile setup tabs.</p></div></div></div>}
      </div>
      <div className="modal-footer"><span><span className="footer-dot" />Per-device proxy · Traffic stays on your network</span><button className="button modal-done" onClick={onClose}>Got it</button></div>
    </section>
  </div>
}
