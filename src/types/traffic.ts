export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD'
export type DevicePlatform = 'Android' | 'iOS' | 'iPadOS' | 'Windows' | 'macOS' | 'Linux' | 'Unknown'
export type DeviceFormFactor = 'Phone' | 'Tablet' | 'Desktop' | 'Unknown'
export type HeaderMap = Record<string, string>

export interface PacketTimings {
  startedAt: string
  latencyMs: number
}

export interface CapturedRequest {
  id: string
  timestamp: string
  method: HttpMethod
  url: string
  domain: string
  path: string
  status: number
  statusText: string
  requestHeaders: HeaderMap
  responseHeaders: HeaderMap
  requestBody: string
  responseBody: string
  sizeBytes: number
  latencyMs: number
  clientIp: string
  userAgent: string
  device: DevicePlatform
  timings: PacketTimings
}

export interface HarHeader {
  name: string
  value: string
}

export interface HarEntry {
  startedDateTime: string
  time: number
  request: {
    method: string
    url: string
    httpVersion: string
    headers: HarHeader[]
    queryString: Array<{ name: string; value: string }>
    cookies: Array<{ name: string; value: string }>
    headersSize: number
    bodySize: number
    postData?: { mimeType: string; text: string }
  }
  response: {
    status: number
    statusText: string
    httpVersion: string
    headers: HarHeader[]
    cookies: Array<{ name: string; value: string }>
    content: { size: number; mimeType: string; text: string }
    redirectURL: string
    headersSize: number
    bodySize: number
  }
  cache: Record<string, unknown>
  timings: { send: number; wait: number; receive: number }
  _clientIp?: string
  _device?: string
}

export interface HarLog {
  log: {
    version: string
    creator: { name: string; version: string }
    entries: HarEntry[]
  }
}
