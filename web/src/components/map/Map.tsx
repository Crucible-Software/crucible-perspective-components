import React, { useEffect, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import maplibregl, { StyleSpecification } from 'maplibre-gl'
import { X } from 'lucide-react'
import '@/shared/theme.css'
import './map.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const MAP_COMPONENT_TYPE = 'crucible.ui.map'

export interface MapMarkerSpec {
  id: string
  lng: number
  lat: number
  label?: string
  color?: string
  popupHtml?: string
  viewPath?: string
  viewParams?: Record<string, unknown>
}

export interface MapGeoJsonLayerSpec {
  id: string
  data: Record<string, unknown>
  type: 'fill' | 'line' | 'circle'
  paint?: Record<string, unknown>
}

export interface MapProps {
  styleUrl: string | StyleSpecification
  center: { lng: number; lat: number }
  zoom: number
  pitch: number
  bearing: number
  markers: MapMarkerSpec[]
  geoJsonLayers: MapGeoJsonLayerSpec[]
  showNavigationControl: boolean
  showScaleControl: boolean
  interactive: boolean
}

const DEFAULT_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }],
}

export function MapComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<MapProps>) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const [webglError, setWebglError] = useState<string | null>(null)
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerSpec | null>(null)

  const styleKey =
    typeof props.styleUrl === 'string' ? props.styleUrl : JSON.stringify(props.styleUrl)

  useEffect(() => {
    const el = hostRef.current
    if (!el) return

    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: el,
        style: props.styleUrl || DEFAULT_STYLE,
        center: [props.center?.lng ?? -98.5795, props.center?.lat ?? 39.8283],
        zoom: props.zoom ?? 14,
        pitch: props.pitch ?? 0,
        bearing: props.bearing ?? 0,
        interactive: props.interactive,
      })
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL map initialization failed')
      return
    }

    setWebglError(null)
    mapRef.current = map

    if (props.showNavigationControl) {
      map.addControl(new maplibregl.NavigationControl(), 'top-right')
    }
    if (props.showScaleControl) {
      map.addControl(new maplibregl.ScaleControl(), 'bottom-left')
    }

    map.on('load', () => {
      componentEvents.fireComponentEvent('onMapLoad', {
        center: { lng: map.getCenter().lng, lat: map.getCenter().lat },
        zoom: map.getZoom(),
      })
    })

    map.on('click', (evt) => {
      const features = map
        .queryRenderedFeatures(evt.point)
        .slice(0, 10)
        .map((f) => ({
          layerId: f.layer?.id ?? null,
          properties: f.properties ?? {},
        }))
      componentEvents.fireComponentEvent('onMapClick', {
        lng: evt.lngLat.lng,
        lat: evt.lngLat.lat,
        features,
      })
    })

    map.on('moveend', () => {
      const c = map.getCenter()
      const b = map.getBounds()
      componentEvents.fireComponentEvent('onMoveEnd', {
        center: { lng: c.lng, lat: c.lat },
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
        bounds: {
          west: b.getWest(),
          south: b.getSouth(),
          east: b.getEast(),
          north: b.getNorth(),
        },
      })
    })

    const ro = new ResizeObserver(() => map.resize())
    ro.observe(el)

    return () => {
      ro.disconnect()
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleKey, props.showNavigationControl, props.showScaleControl, props.interactive])

  // Sync markers
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    for (const spec of props.markers ?? []) {
      const marker = new maplibregl.Marker({ color: spec.color || '#2563eb' })
        .setLngLat([spec.lng, spec.lat])
        .addTo(map)

      if (spec.popupHtml && !spec.viewPath) {
        marker.setPopup(new maplibregl.Popup({ offset: 24 }).setHTML(spec.popupHtml))
      }

      marker.getElement().addEventListener('click', (e) => {
        e.stopPropagation()
        if (spec.viewPath) {
          setSelectedMarker(spec)
        }
        componentEvents.fireComponentEvent('onMarkerClick', {
          id: spec.id,
          lng: spec.lng,
          lat: spec.lat,
          label: spec.label ?? null,
        })
      })

      markersRef.current.push(marker)
    }
  }, [props.markers, componentEvents])

  // Sync GeoJSON overlay layers once map style is loaded
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const applyLayers = () => {
      for (const layer of props.geoJsonLayers ?? []) {
        const srcId = `crucible-src-${layer.id}`
        const layerId = `crucible-layer-${layer.id}`
        const existing = map.getSource(srcId) as maplibregl.GeoJSONSource | undefined
        if (existing) {
          existing.setData(layer.data as never)
        } else {
          map.addSource(srcId, { type: 'geojson', data: layer.data as never })
          map.addLayer({
            id: layerId,
            type: layer.type,
            source: srcId,
            paint: layer.paint ?? {},
          } as maplibregl.AddLayerObject)
        }
      }
    }
    if (map.isStyleLoaded()) {
      applyLayers()
    } else {
      map.once('load', applyLayers)
    }
  }, [props.geoJsonLayers])

  useCrucibleBridge(store, () => ({
    map: mapRef.current,
    flyTo: (a: { lng?: number; lat?: number; zoom?: number; pitch?: number; bearing?: number; duration?: number } = {}) => {
      const m = mapRef.current
      if (!m) return
      const opts: maplibregl.FlyToOptions = { duration: a.duration ?? 800 }
      if (typeof a.lng === 'number' && typeof a.lat === 'number') opts.center = [a.lng, a.lat]
      if (typeof a.zoom === 'number') opts.zoom = a.zoom
      if (typeof a.pitch === 'number') opts.pitch = a.pitch
      if (typeof a.bearing === 'number') opts.bearing = a.bearing
      m.flyTo(opts)
    },
    fitBounds: (a: { west?: number; south?: number; east?: number; north?: number; padding?: number; duration?: number } = {}) => {
      const m = mapRef.current
      if (!m) return
      if (
        typeof a.west === 'number' &&
        typeof a.south === 'number' &&
        typeof a.east === 'number' &&
        typeof a.north === 'number'
      ) {
        m.fitBounds(
          [
            [a.west, a.south],
            [a.east, a.north],
          ],
          { padding: a.padding ?? 40, duration: a.duration ?? 800 },
        )
      }
    },
    getCamera: () => {
      const m = mapRef.current
      if (!m) return null
      const c = m.getCenter()
      return {
        center: { lng: c.lng, lat: c.lat },
        zoom: m.getZoom(),
        pitch: m.getPitch(),
        bearing: m.getBearing(),
      }
    },
  }))

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-map'] })} data-testid="crucible-map">
      {webglError ? (
        <div className="crucible-map-fallback" data-testid="crucible-map-fallback">
          <strong>MapLibre GL</strong>
          <span>{webglError}</span>
          <span>
            Center: {props.center?.lat?.toFixed(4)}, {props.center?.lng?.toFixed(4)} (z{props.zoom})
          </span>
        </div>
      ) : (
        <div ref={hostRef} className="crucible-map-canvas" />
      )}

      {selectedMarker?.viewPath && (
        <div className="crucible-map-popup-overlay" data-testid="crucible-map-view-popup">
          <div className="crucible-map-popup-header">
            <span>{selectedMarker.label || selectedMarker.id}</span>
            <button
              type="button"
              className="crucible-btn crucible-btn-icon"
              aria-label="Close marker view"
              onClick={() => setSelectedMarker(null)}
            >
              <X size={13} />
            </button>
          </div>
          <div className="crucible-map-popup-body">
            <EmbeddedPerspectiveView
              store={store}
              viewPath={selectedMarker.viewPath}
              viewParams={selectedMarker.viewParams}
              slotId={`map-marker-${selectedMarker.id}`}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export class MapMeta implements ComponentMeta {
  getComponentType(): string {
    return MAP_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return MapComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 640, height: 420 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): MapProps {
    const styleRaw = tree.read('styleUrl', DEFAULT_STYLE)
    const centerRaw = (tree.readObject('center', { lng: -98.5795, lat: 39.8283 }) as {
      lng?: number
      lat?: number
    }) ?? { lng: -98.5795, lat: 39.8283 }
    return {
      styleUrl:
        typeof styleRaw === 'string' || (styleRaw && typeof styleRaw === 'object')
          ? (styleRaw as string | StyleSpecification)
          : DEFAULT_STYLE,
      center: {
        lng: typeof centerRaw.lng === 'number' ? centerRaw.lng : -98.5795,
        lat: typeof centerRaw.lat === 'number' ? centerRaw.lat : 39.8283,
      },
      zoom: tree.readNumber('zoom', 14),
      pitch: tree.readNumber('pitch', 0),
      bearing: tree.readNumber('bearing', 0),
      markers: (tree.readArray('markers', []) as MapMarkerSpec[]) ?? [],
      geoJsonLayers: (tree.readArray('geoJsonLayers', []) as MapGeoJsonLayerSpec[]) ?? [],
      showNavigationControl: tree.readBoolean('showNavigationControl', true),
      showScaleControl: tree.readBoolean('showScaleControl', true),
      interactive: tree.readBoolean('interactive', true),
    }
  }
}
