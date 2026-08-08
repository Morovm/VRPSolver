/**
 * Geometry and colour helpers for the route results map.
 *
 * Pure functions, deliberately free of React and of the Neshan SDK: the
 * basemap cannot load without network access to Neshan, so this is the only
 * layer of the map that can be verified automatically.
 */

/** Distinct, map-legible hues. Cycled when there are more routes than colors. */
export const ROUTE_COLORS = [
  '#2563eb', // blue
  '#dc2626', // red
  '#16a34a', // green
  '#ea580c', // orange
  '#9333ea', // purple
  '#0891b2', // cyan
  '#b45309', // amber
  '#db2777', // pink
] as const

export function routeColor(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length]
}

/** Depot position. Read at build time, matching how the app gets all config. */
export const DEPOT: { lat: number; lng: number } = {
  lat: Number(process.env.NEXT_PUBLIC_DEPOT_LAT ?? 35.6892),
  lng: Number(process.env.NEXT_PUBLIC_DEPOT_LON ?? 51.389),
}

export interface RouteMapStop {
  latitude: number
  longitude: number
  label: string
  sequence: number
}

/**
 * Orders created without picking a point on the map carry 0,0 — plotting those
 * would drop a marker in the Gulf of Guinea, so they are filtered out.
 */
export const isFinitePoint = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)

/** `[lng, lat]` ring for one route: depot -> stops in visiting order -> depot. */
export function buildRouteLine(
  stops: RouteMapStop[],
  depot: { lat: number; lng: number } = DEPOT,
): Array<[number, number]> {
  const usable = stops.filter((s) => isFinitePoint(s.latitude, s.longitude))
  if (usable.length === 0) return []

  const hasDepot = isFinitePoint(depot.lat, depot.lng)
  const coords: Array<[number, number]> = []
  if (hasDepot) coords.push([depot.lng, depot.lat])
  usable.forEach((s) => coords.push([s.longitude, s.latitude]))
  if (hasDepot) coords.push([depot.lng, depot.lat])
  return coords
}

/** GeoJSON Feature the 'line' layer is sourced from. */
export function buildRouteFeature(
  stops: RouteMapStop[],
  depot: { lat: number; lng: number } = DEPOT,
) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: buildRouteLine(stops, depot),
    },
  }
}
