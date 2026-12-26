# PacketLens — Universal Network Inspector

PacketLens is a light-themed network traffic inspector for phones, tablets, desktops, and web apps. Inspect proxied HTTP/HTTPS requests, payloads, headers, and response timing in one workspace. The request feed starts empty and fills from a live bridge or imported HAR file. It also includes generated cURL and `fetch()` snippets and an optional local Ollama debugger.

## Run locally

```sh
npm install
npm run dev
```

The request feed starts empty. Connect the local bridge to capture live traffic or import a HAR file. Open **Setup steps** for proxy instructions for Android, iOS/iPadOS, Windows, macOS, and Linux.

## Deploy on GitHub Pages

The GitHub Actions workflow builds and deploys the frontend when changes are pushed to `main`, and can also be started manually. To enable publishing, set the repository's **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The live bridge remains local and is not deployed with the static frontend.

## Live traffic bridge

The project-root [`bridge.py`](./bridge.py) is the copyable and downloadable mitmproxy addon shown in the in-app setup guide. It uses Python's standard library for its WebSocket bridge, so no separate `pip` package is required. In PowerShell, copy it over any older Downloads version:

```powershell
Set-Location "D:\AI Dev New Projects\2027\PacketLens"
Copy-Item .\bridge.py "$HOME\Downloads\bridge.py" -Force
```

Then run the current copy:

```sh
Set-Location "$HOME\Downloads"
mitmdump -s .\bridge.py --listen-host 0.0.0.0 --listen-port 8080
```

After installing mitmproxy, reopen PowerShell so the `mitmdump` command is available.
Connect PacketLens to `ws://localhost:8765`, then configure each device's HTTP/HTTPS proxy to the PC's local IP on port `8080` and install/trust the mitmproxy CA certificate on that device. A typical 5G router does not automatically route its clients through PacketLens; automatic LAN-wide interception requires router redirection support or a dedicated gateway. System proxies may not be honored by every app, and certificate pinning can block HTTPS body inspection. Only inspect devices and traffic you are authorized to monitor.

## Uninstall the traffic bridge

1. Stop the running bridge with **Ctrl+C** in its PowerShell window.
2. Remove mitmproxy with WinGet:

   ```powershell
   winget uninstall --id mitmproxy.mitmproxy --exact --source winget
   ```

3. The current bridge has no separate Python package to uninstall. If you installed `websockets` only while following an older version of these instructions, you may remove it with `pip uninstall websockets`; keep it if another project uses it.
4. On every device where you installed the mitmproxy CA, remove that CA certificate (and its profile on iOS) from the device's certificate/profile settings. Changing the proxy back to its previous setting does not remove the trusted certificate.

## Local AI debugger

The inspector can send the selected request context to Ollama's `/api/generate` endpoint. The defaults are `http://localhost:11434` and `qwen2.5-coder:7b`; install and run Ollama with the chosen model locally before using either debugger action.

## Checks

```sh
npm run build
npm run lint
```
