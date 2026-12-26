import type { CapturedRequest } from '../types/traffic'

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

export function generateCurl(request: CapturedRequest): string {
  const parts = [`curl -X ${request.method} ${shellQuote(request.url)}`]
  for (const [name, value] of Object.entries(request.requestHeaders)) {
    parts.push(`  -H ${shellQuote(`${name}: ${value}`)}`)
  }
  if (request.requestBody) parts.push(`  --data-raw ${shellQuote(request.requestBody)}`)
  return parts.join(' \\\n')
}

export function generateFetch(request: CapturedRequest): string {
  const headers = Object.fromEntries(
    Object.entries(request.requestHeaders).filter(([name]) => !['host', 'content-length', 'connection'].includes(name.toLowerCase())),
  )
  return `const response = await fetch(${JSON.stringify(request.url)}, {\n  method: ${JSON.stringify(request.method)},\n  headers: ${JSON.stringify(headers, null, 2).replaceAll('\n', '\n  ')},${request.requestBody ? `\n  body: ${JSON.stringify(request.requestBody)},` : ''}\n});\n\nconst data = await response.json();\nconsole.log(response.status, data);`
}
