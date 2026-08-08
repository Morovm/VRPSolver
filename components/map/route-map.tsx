'use client'

/**
 * Read-only results map for optimized routes.
 *
 * Reuses the same @neshan-maps-platform SDK integration as the order form —
 * same `web.` map key, same dynamic import with SSR disabled. No new Neshan
 * key type and no new Neshan endpoint.
 *
 * The connecting lines are straight segments between consecutive stops, not
 * road geometry: the optimizer only returns distances and durations, never a
 * polyline. They convey visiting order, not the physical path driven.
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { Loader2, MapPin } from 'lucide-react'

import { Card } from '@/components/ui/card'

const NeshanMapDynamic = dynamic(
  () =>
    import('@neshan-maps-platform/mapbox-gl-react').then((mod) => mod.MapComponent),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-muted rounded-lg flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">در حال بارگذاری نقشه...</p>
        </div>
      </div>
    ),
  },
)

import {
  buildRouteFeature,
  DEPOT,
  isFinitePoint,
  routeColor,
  type RouteMapStop,
} from '@/lib/route-geometry'

// Re-exported so pages can pull the map and its palette from one import.
export {
  buildRouteFeature,
  buildRouteLine,
  DEPOT,
  isFinitePoint,
  ROUTE_COLORS,
  routeColor,
  type RouteMapStop,
} from '@/lib/route-geometry'

export interface RouteMapRoute {
  id: string
  vehicleName: string
  stops: RouteMapStop[]
}

export interface RouteMapUnassigned {
  id: string
  latitude: number
  longitude: number
  label: string
}

export interface RouteMapProps {
  routes: RouteMapRoute[]
  unassigned?: RouteMapUnassigned[]
  height?: number
}

function markerElement(color: string, text: string, title: string): HTMLElement {
  const el = document.createElement('div')
  el.title = title
  el.style.cssText = [
    'display:flex', 'align-items:center', 'justify-content:center',
    'width:26px', 'height:26px', 'border-radius:50%',
    `background:${color}`, 'color:#fff',
    'border:2px solid #fff', 'box-shadow:0 1px 4px rgba(0,0,0,.4)',
    'font-size:12px', 'font-weight:700', 'line-height:1',
    'font-family:inherit',
  ].join(';')
  el.textContent = text
  return el
}

function depotElement(): HTMLElement {
  const el = document.createElement('div')
  el.title = 'انبار (مبدأ)'
  el.style.cssText = [
    'display:flex', 'align-items:center', 'justify-content:center',
    'width:32px', 'height:32px', 'border-radius:8px',
    'background:#111827', 'color:#fff',
    'border:2px solid #fff', 'box-shadow:0 2px 6px rgba(0,0,0,.5)',
    'font-size:15px', 'line-height:1',
  ].join(';')
  el.textContent = '★'
  return el
}

export function RouteMap({ routes, unassigned = [], height = 420 }: RouteMapProps) {
  const [map, setMap] = React.useState<any>(null)
  const markersRef = React.useRef<any[]>([])
  const layerIdsRef = React.useRef<string[]>([])
  // Bumped when the style finishes loading, to re-run the draw and add the
  // line layers. Markers do not need the style and are added immediately.
  const [styleTick, setStyleTick] = React.useState(0)

  const handleMapReady = React.useCallback((m: any) => {
    if (!m) return
    setMap(m)
    if (m.isStyleLoaded?.()) setStyleTick((t) => t + 1)
    else m.once('load', () => setStyleTick((t) => t + 1))
  }, [])

  // Draw (and redraw) whenever the data or the map changes.
  React.useEffect(() => {
    if (!map) return

    let cancelled = false
    const styleReady = Boolean(map.isStyleLoaded?.())

    import('@neshan-maps-platform/mapbox-gl').then((nmp) => {
      if (cancelled) return
      const mapboxgl: any = (nmp as any).default ?? nmp

      // --- clear previous render
      markersRef.current.forEach((m) => {
        try { m.remove() } catch { /* already detached */ }
      })
      markersRef.current = []
      layerIdsRef.current.forEach((id) => {
        try {
          if (map.getLayer(id)) map.removeLayer(id)
          if (map.getSource(id)) map.removeSource(id)
        } catch { /* style may have been swapped */ }
      })
      layerIdsRef.current = []

      const bounds = new mapboxgl.LngLatBounds()
      let anyPoint = false

      // --- depot
      if (isFinitePoint(DEPOT.lat, DEPOT.lng)) {
        markersRef.current.push(
          new mapboxgl.Marker({ element: depotElement() })
            .setLngLat([DEPOT.lng, DEPOT.lat])
            .addTo(map),
        )
        bounds.extend([DEPOT.lng, DEPOT.lat])
        anyPoint = true
      }

      // --- one line + numbered markers per route
      routes.forEach((route, routeIdx) => {
        const color = routeColor(routeIdx)
        const stops = route.stops.filter((s) =>
          isFinitePoint(s.latitude, s.longitude),
        )
        if (stops.length === 0) return

        // Line layers require a loaded style; markers below do not. When the
        // basemap cannot load, the stops still plot.
        if (styleReady) {
          const id = `route-line-${route.id}`
          try {
            map.addSource(id, {
              type: 'geojson',
              data: buildRouteFeature(stops),
            })
            map.addLayer({
              id,
              type: 'line',
              source: id,
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: { 'line-color': color, 'line-width': 3, 'line-opacity': 0.85 },
            })
            layerIdsRef.current.push(id)
          } catch { /* duplicate id means the previous cleanup lost a race */ }
        }

        stops.forEach((stop) => {
          markersRef.current.push(
            new mapboxgl.Marker({
              element: markerElement(
                color,
                String(stop.sequence),
                `${route.vehicleName} — ${stop.sequence}. ${stop.label}`,
              ),
            })
              .setLngLat([stop.longitude, stop.latitude])
              .addTo(map),
          )
          bounds.extend([stop.longitude, stop.latitude])
          anyPoint = true
        })
      })

      // --- unassigned orders, deliberately drab so they read as "left out"
      unassigned
        .filter((o) => isFinitePoint(o.latitude, o.longitude))
        .forEach((order) => {
          markersRef.current.push(
            new mapboxgl.Marker({
              element: markerElement('#6b7280', '×', `تخصیص نیافته: ${order.label}`),
            })
              .setLngLat([order.longitude, order.latitude])
              .addTo(map),
          )
          bounds.extend([order.longitude, order.latitude])
          anyPoint = true
        })

      if (anyPoint && !bounds.isEmpty()) {
        try {
          map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 0 })
        } catch { /* degenerate bounds (single point) — keep default view */ }
      }
    })

    return () => {
      cancelled = true
    }
  }, [map, routes, unassigned, styleTick])

  // Detach markers when the panel unmounts.
  React.useEffect(
    () => () => {
      markersRef.current.forEach((m) => {
        try { m.remove() } catch { /* noop */ }
      })
      markersRef.current = []
    },
    [],
  )

  const totalStops = routes.reduce((n, r) => n + r.stops.length, 0)

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <MapPin className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">نقشه مسیرها</h2>
      </div>

      <div
        style={{ width: '100%', height: `${height}px` }}
        className="border border-border rounded-lg overflow-hidden"
      >
        <NeshanMapDynamic
          options={{
            mapKey: process.env.NEXT_PUBLIC_NESHAN_MAPS_API_KEY || '',
            mapType: 'neshanVector' as any,
            center: [DEPOT.lng, DEPOT.lat],
            zoom: 11,
          }}
          mapSetter={handleMapReady}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-4 w-4 rounded"
            style={{ background: '#111827' }}
          />
          <span className="text-muted-foreground">انبار</span>
        </span>

        {routes.map((route, idx) => (
          <span key={route.id} className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-6 rounded-full"
              style={{ background: routeColor(idx) }}
            />
            <span className="text-foreground">
              {route.vehicleName}
              <span className="text-muted-foreground">
                {' '}
                ({route.stops.length} توقف)
              </span>
            </span>
          </span>
        ))}

        {unassigned.length > 0 && (
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-4 w-4 rounded-full"
              style={{ background: '#6b7280' }}
            />
            <span className="text-muted-foreground">
              تخصیص نیافته ({unassigned.length})
            </span>
          </span>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        خطوط، ترتیب توقف‌ها را نشان می‌دهند و مسیر واقعی خیابان‌ها نیستند.
        مجموع {totalStops} توقف در {routes.length} مسیر.
      </p>
    </Card>
  )
}
