import type { DeviceFormFactor, DevicePlatform } from '../types/traffic'

export interface DeviceInfo {
  platform: DevicePlatform
  formFactor: DeviceFormFactor
}

export function getDeviceInfo(userAgent: string): DeviceInfo {
  if (/\bipad\b/i.test(userAgent)) return { platform: 'iPadOS', formFactor: 'Tablet' }
  if (/\b(iphone|ipod)\b/i.test(userAgent)) return { platform: 'iOS', formFactor: 'Phone' }
  if (/android/i.test(userAgent)) {
    return { platform: 'Android', formFactor: /mobile/i.test(userAgent) ? 'Phone' : 'Tablet' }
  }
  if (/windows phone/i.test(userAgent)) return { platform: 'Windows', formFactor: 'Phone' }
  if (/windows nt|win64|win32/i.test(userAgent)) return { platform: 'Windows', formFactor: 'Desktop' }
  if (/macintosh|mac os x/i.test(userAgent)) return { platform: 'macOS', formFactor: 'Desktop' }
  if (/linux|x11/i.test(userAgent)) return { platform: 'Linux', formFactor: 'Desktop' }
  if (/tablet/i.test(userAgent)) return { platform: 'Unknown', formFactor: 'Tablet' }
  if (/mobile/i.test(userAgent)) return { platform: 'Unknown', formFactor: 'Phone' }
  return { platform: 'Unknown', formFactor: 'Unknown' }
}
