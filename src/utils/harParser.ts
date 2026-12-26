import type { CapturedRequest, HarEntry, HarLog, HeaderMap, HttpMethod } from '../types/traffic'
import { getDeviceInfo } from './deviceInfo'

const mapHeaders = (headers: HarEntry['request']['headers']): HeaderMap =>
  Object.fromEntries(headers.map(({ name, value }) => [name.toLowerCase(), value]))

function parseMethod(value: string): HttpMethod {
  const method = value.toUpperCase()
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].includes(method)) {
    throw new Error(`Unsupported HTTP method in HAR: ${value}`)
  }
  return method as HttpMethod
}

function parseEntry(entry: HarEntry, index: number): CapturedRequest {
  const url = new URL(entry.request.url)
  const requestHeaders = mapHeaders(entry.request.headers)
  const responseHeaders = mapHeaders(entry.response.headers)
  const body = entry.request.postData?.text ?? ''
  const responseBody = entry.response.content.text ?? ''
  const agent = requestHeaders['user-agent'] ?? ''
  const { platform: device } = getDeviceInfo(agent)
  return {
    id: `har_${index}_${crypto.randomUUID()}`,
    timestamp: entry.startedDateTime,
    method: parseMethod(entry.request.method),
    url: entry.request.url,
    domain: url.hostname,
    path: `${url.pathname}${url.search}`,
    status: entry.response.status,
    statusText: entry.response.statusText,
    requestHeaders,
    responseHeaders,
    requestBody: body,
    responseBody,
    sizeBytes: entry.response.content.size || entry.response.bodySize || 0,
    latencyMs: entry.time,
    clientIp: entry._clientIp ?? 'Unknown',
    userAgent: agent || 'Unknown',
    device,
    timings: { startedAt: entry.startedDateTime, latencyMs: entry.time },
  }
}

export async function importHar(file: File): Promise<CapturedRequest[]> {
  const parsed: unknown = JSON.parse(await file.text())
  if (!parsed || typeof parsed !== 'object' || !('log' in parsed)) throw new Error('Invalid HAR file: missing log object.')
  const har = parsed as HarLog
  if (!Array.isArray(har.log.entries)) throw new Error('Invalid HAR file: log.entries must be an array.')
  return har.log.entries.map(parseEntry)
}

export function exportHar(requests: CapturedRequest[]): HarLog {
  return {
    log: {
      version: '1.2',
      creator: { name: 'PacketLens', version: '1.0.0' },
      entries: requests.map((packet) => {
        const url = new URL(packet.url)
        const requestHeaders = Object.entries(packet.requestHeaders).map(([name, value]) => ({ name, value }))
        const responseHeaders = Object.entries(packet.responseHeaders).map(([name, value]) => ({ name, value }))
        return {
          startedDateTime: packet.timestamp,
          time: packet.latencyMs,
          request: {
            method: packet.method,
            url: packet.url,
            httpVersion: 'HTTP/1.1',
            headers: requestHeaders,
            queryString: [...url.searchParams].map(([name, value]) => ({ name, value })),
            cookies: [],
            headersSize: -1,
            bodySize: new Blob([packet.requestBody]).size,
            ...(packet.requestBody ? { postData: { mimeType: packet.requestHeaders['content-type'] ?? 'text/plain', text: packet.requestBody } } : {}),
          },
          response: {
            status: packet.status,
            statusText: packet.statusText,
            httpVersion: 'HTTP/1.1',
            headers: responseHeaders,
            cookies: [],
            content: { size: packet.sizeBytes, mimeType: packet.responseHeaders['content-type'] ?? 'text/plain', text: packet.responseBody },
            redirectURL: '',
            headersSize: -1,
            bodySize: packet.sizeBytes,
          },
          cache: {},
          timings: { send: 0, wait: packet.latencyMs, receive: 0 },
          _clientIp: packet.clientIp,
          _device: packet.device,
        }
      }),
    },
  }
}
