/**
 * GeoLink utilities for generating location links
 * Supports various mapping services
 */

export interface LocationPoint {
  latitude: number
  longitude: number
  name?: string
}

/**
 * Generate Google Maps link for a location
 */
export function generateGoogleMapsLink(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`
}

/**
 * Generate Google Maps directions link from origin to multiple destinations
 */
export function generateGoogleMapsDirections(points: LocationPoint[]): string {
  if (points.length === 0) return ''

  // A single stop would otherwise become origin === destination, i.e. a
  // zero-length "from X to X" route. Point at the location instead.
  if (points.length === 1) {
    return generateGoogleMapsLink(points[0].latitude, points[0].longitude)
  }

  const origin = points[0]
  const destination = points[points.length - 1]
  const waypoints = points.slice(1, -1)
  
  let url = `https://www.google.com/maps/dir/${origin.latitude},${origin.longitude}`
  
  waypoints.forEach(point => {
    url += `/${point.latitude},${point.longitude}`
  })
  
  url += `/${destination.latitude},${destination.longitude}`
  
  return url
}

/**
 * Generate Neshan Maps link (Persian equivalent, works in Iran)
 */
export function generateNeshanMapsLink(latitude: number, longitude: number, name?: string): string {
  const encodedName = name ? encodeURIComponent(name) : ''
  return `https://neshan.org/?lat=${latitude}&lng=${longitude}&title=${encodedName}`
}

/**
 * Generate Neshan Maps route link.
 *
 * NON-FUNCTIONAL — DO NOT USE. This URL scheme does not exist.
 *
 * Neshan's own production routing code (read directly from their bundle)
 * parses only `/maps/routing/{type}/origin/{lat},{lng}/destination/{lat},{lng}`
 * — there is no waypoint capture group, so a multi-stop route is structurally
 * unrepresentable in any Neshan URL. The `?point_0=&point_1=` form below was
 * invented and silently produces a dead link.
 *
 * Kept only as a reference for Phase 7, where the driver link becomes an
 * internal share page (/share/route/[token]) listing the stops, each with a
 * verified single-point Neshan link (`https://nshn.ir/?lat=..&lng=..`, which
 * 301s to `https://neshan.org/maps/share/{lat},{lng}`).
 *
 * Callers currently use generateGoogleMapsDirections instead, which supports
 * arbitrary waypoints and is built entirely client-side.
 */
export function generateNeshanMapsRoute(points: LocationPoint[]): string {
  if (points.length === 0) return ''
  
  // Neshan uses a specific format for routes
  let url = 'https://neshan.org/route'
  const params = points.map((p, idx) => `point_${idx}=${p.latitude},${p.longitude}`).join('&')
  
  return `${url}?${params}`
}

/**
 * Generate WhatsApp share link with geolink
 */
export function generateWhatsAppGeoLink(points: LocationPoint[], driverName?: string): string {
  const route = generateGoogleMapsDirections(points)
  const message = `سلام ${driverName || 'راننده'} 👋\n\nمسیر تحویل شما آماده است:\n${route}\n\nلطفا بر روی لینک کلیک کنید و شروع به هدایتنگاری کنید.`
  
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

/**
 * Generate Telegram share link with geolink
 */
export function generateTelegramGeoLink(points: LocationPoint[], driverName?: string): string {
  const route = generateGoogleMapsDirections(points)
  const message = `سلام ${driverName || 'راننده'} 👋\n\nمسیر تحویل شما آماده است:\n${route}\n\nلطفا بر روی لینک کلیک کنید.`
  
  return `https://t.me/share/url?url=${encodeURIComponent(route)}&text=${encodeURIComponent(message)}`
}

/**
 * Generate SMS share link (for displaying on page)
 */
export function generateSMSGeoLink(phoneNumber: string, locationLink: string): string {
  const message = `مسیر تحویل شما: ${locationLink}`
  return `sms:${phoneNumber}?body=${encodeURIComponent(message)}`
}

/**
 * Format coordinates for display
 */
export function formatCoordinates(latitude: number, longitude: number): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
}

/**
 * Copy link to clipboard
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (err) {
    console.error('خطا در کپی کردن:', err)
    return false
  }
}

/**
 * Share link via native share API if available
 */
export async function shareLink(title: string, text: string, url: string): Promise<boolean> {
  if (!navigator.share) {
    return false
  }
  
  try {
    await navigator.share({
      title,
      text,
      url,
    })
    return true
  } catch (err) {
    console.error('خطا در اشتراک‌گذاری:', err)
    return false
  }
}
