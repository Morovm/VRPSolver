import { describe, expect, it } from 'vitest'

import {
  buildRouteFeature,
  buildRouteLine,
  isFinitePoint,
  ROUTE_COLORS,
  routeColor,
  type RouteMapStop,
} from '../route-geometry'

/**
 * The Neshan basemap cannot load without network access to Neshan, so the map
 * cannot be verified by rendering it. These cover the pure geometry the map
 * draws, which is where a silent mistake would actually hurt: a route drawn in
 * the wrong order, or one that never returns to the depot.
 */

const DEPOT = { lat: 35.6892, lng: 51.389 }

const stop = (seq: number, lat: number, lng: number): RouteMapStop => ({
  latitude: lat,
  longitude: lng,
  label: `stop ${seq}`,
  sequence: seq,
})

describe('buildRouteLine', () => {
  it('starts and ends at the depot', () => {
    const line = buildRouteLine([stop(1, 35.7, 51.4), stop(2, 35.72, 51.42)], DEPOT)
    expect(line[0]).toEqual([DEPOT.lng, DEPOT.lat])
    expect(line[line.length - 1]).toEqual([DEPOT.lng, DEPOT.lat])
  })

  it('emits [lng, lat] order, not [lat, lng]', () => {
    // Tehran: longitude ~51, latitude ~35. Getting this backwards puts every
    // marker in the Indian Ocean, so it is worth pinning explicitly.
    const line = buildRouteLine([stop(1, 35.7, 51.4)], DEPOT)
    expect(line[1]).toEqual([51.4, 35.7])
    line.forEach(([lng, lat]) => {
      expect(lng).toBeGreaterThan(50)
      expect(lat).toBeLessThan(40)
    })
  })

  it('preserves visiting order', () => {
    const line = buildRouteLine(
      [stop(1, 35.71, 51.41), stop(2, 35.72, 51.42), stop(3, 35.73, 51.43)],
      DEPOT,
    )
    expect(line).toEqual([
      [51.389, 35.6892],
      [51.41, 35.71],
      [51.42, 35.72],
      [51.43, 35.73],
      [51.389, 35.6892],
    ])
  })

  it('has stop count + 2 points', () => {
    for (const n of [1, 3, 15]) {
      const stops = Array.from({ length: n }, (_, i) => stop(i + 1, 35.7 + i / 100, 51.4))
      expect(buildRouteLine(stops, DEPOT)).toHaveLength(n + 2)
    }
  })

  it('drops unplaced stops rather than drawing to null island', () => {
    // Orders created without picking a point on the map carry 0,0.
    const line = buildRouteLine(
      [stop(1, 35.71, 51.41), stop(2, 0, 0), stop(3, 35.73, 51.43)],
      DEPOT,
    )
    expect(line).toHaveLength(4)
    expect(line).not.toContainEqual([0, 0])
  })

  it('returns nothing when no stop is usable', () => {
    expect(buildRouteLine([], DEPOT)).toEqual([])
    expect(buildRouteLine([stop(1, 0, 0)], DEPOT)).toEqual([])
  })

  it('omits the depot legs when the depot is unset', () => {
    const line = buildRouteLine([stop(1, 35.7, 51.4)], { lat: 0, lng: 0 })
    expect(line).toEqual([[51.4, 35.7]])
  })
})

describe('buildRouteFeature', () => {
  it('produces a valid GeoJSON LineString Feature', () => {
    const f = buildRouteFeature([stop(1, 35.7, 51.4), stop(2, 35.72, 51.42)], DEPOT)
    expect(f.type).toBe('Feature')
    expect(f.geometry.type).toBe('LineString')
    expect(Array.isArray(f.geometry.coordinates)).toBe(true)
    // A LineString needs at least two positions to be renderable.
    expect(f.geometry.coordinates.length).toBeGreaterThanOrEqual(2)
    f.geometry.coordinates.forEach((c) => {
      expect(c).toHaveLength(2)
      expect(Number.isFinite(c[0])).toBe(true)
      expect(Number.isFinite(c[1])).toBe(true)
    })
  })
})

describe('isFinitePoint', () => {
  it('rejects the unset-coordinate sentinel and non-numbers', () => {
    expect(isFinitePoint(35.7, 51.4)).toBe(true)
    expect(isFinitePoint(0, 0)).toBe(false)
    expect(isFinitePoint(NaN, 51.4)).toBe(false)
    expect(isFinitePoint(35.7, Infinity)).toBe(false)
  })

  it('accepts a point on a single zero axis', () => {
    expect(isFinitePoint(0, 51.4)).toBe(true)
  })
})

describe('routeColor', () => {
  it('gives each of the first eight routes a distinct color', () => {
    const used = Array.from({ length: 8 }, (_, i) => routeColor(i))
    expect(new Set(used).size).toBe(8)
  })

  it('cycles instead of running out', () => {
    expect(routeColor(8)).toBe(routeColor(0))
    expect(routeColor(19)).toBe(routeColor(3))
    expect(routeColor(100)).toBe(ROUTE_COLORS[100 % ROUTE_COLORS.length])
  })

  it('always returns a hex color', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(routeColor(i)).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})
