<p align="center">
  <img src="./public/packetlens-logo.png" alt="PacketLens — a network traffic inspector for modern devices" width="640">
</p>

<p align="center">
  Inspect proxied HTTP and HTTPS traffic from phones, tablets, desktops, and web apps.
</p>

<p align="center">
  <img src="./public/packetlens-poster.png" alt="PacketLens promotional poster showing request inspection across devices" width="480">
</p>

<p align="center">
  <em>Promotional artwork; the “Local AI Debugging” item shown is not part of the current app.</em>
</p>

## Features

- Capture proxied traffic through the local [mitmproxy](https://mitmproxy.org/) bridge.
- Inspect request and response headers, payloads, status codes, and timing.
- Import and export HAR files.
- Review observed client devices and generate cURL and JavaScript `fetch()` snippets.
- Keep the capture workflow local to your machine.

## Get started

Install the dependencies and start the development server:

```sh
npm install
npm run dev
```

The request feed starts empty. To inspect existing traffic, import a HAR file from the toolbar. To capture live traffic, follow **Setup steps** in the app.

## Capture live traffic

1. Install [mitmproxy](https://docs.mitmproxy.org/stable/overview-installation/) on the computer running PacketLens.
2. From the project root, start the included bridge:

   ```powershell
   mitmdump -s .\bridge.py --listen-host 0.0.0.0 --listen-port 8080
   ```

3. Connect PacketLens to `ws://localhost:8765` in the toolbar.
4. Configure the device's HTTP/HTTPS proxy to use the computer's local IP address on port `8080`.
5. Install and trust the mitmproxy CA certificate on the device to inspect HTTPS traffic.

Device setup details are available in the app under **Setup steps**. Certificate pinning can prevent some apps from accepting the proxy certificate or exposing decrypted response bodies. Only inspect devices and traffic you are authorized to monitor.

## Deploy

The GitHub Actions workflow builds and deploys the frontend when changes are pushed to `main`, and can also be started manually. To enable publishing, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The live traffic bridge must run separately on your machine; it is not deployed with the static frontend.

## Checks

```sh
npm run build
npm run lint
```
