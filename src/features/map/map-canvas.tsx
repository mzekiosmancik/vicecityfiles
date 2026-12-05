"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type FilterSpecification,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { createElement, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Crosshair, Maximize, Minus, Plus } from "lucide-react";
import { artBounds, fromLngLat, toLngLat, type MapCategory, type MapDataset } from "@/lib/map-data";
import { mapIcon } from "@/features/map/map-icons";

export interface MapCanvasProps {
  data: MapDataset;
  visible: Set<string>;
  found: Set<string>;
  hideFound: boolean;
  selectedId: string | null;
  /** Bumped when the camera should move to the selected marker (sidebar/search/deep link). */
  focusToken: number;
  onSelect: (id: string | null) => void;
  /** Editor helper: show art-pixel coordinates of clicks. */
  editMode?: boolean;
}

// Served by src/app/map/maplibre-gl-worker.mjs/route.ts (webpack doesn't bundle MapLibre's worker).
setWorkerUrl(`${window.location.origin}/map/maplibre-gl-worker.mjs`);

const SOURCE = "locations";
const ICON_LAYER = "location-icons";
const HALO_LAYER = "location-halo";
const iconName = (categoryId: string) => `cat-${categoryId}`;

/** Keep the art clear of the floating sidebar (desktop) or the search bar (mobile). */
function viewPadding(map: MapLibreMap) {
  const wide = map.getContainer().clientWidth >= 1024;
  return wide ? { top: 24, bottom: 24, left: 372, right: 72 } : { top: 72, bottom: 24, left: 12, right: 12 };
}

/* ── Marker icons: category colour disc with a lucide glyph, drawn once per category ── */

function svgMarkup(category: MapCategory): string {
  const Icon = mapIcon(category.icon);
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Icon, { size: 22, color: "#0b0a12", strokeWidth: 2.4 })));
  const markup = host.innerHTML;
  root.unmount();
  return markup;
}

async function buildIcon(category: MapCategory): Promise<ImageData> {
  const ratio = 2;
  const size = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * ratio;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(ratio, ratio);

  const c = size / 2;
  ctx.beginPath();
  ctx.arc(c, c, 18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(7,6,11,0.9)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, 15.5, 0, Math.PI * 2);
  ctx.fillStyle = category.color;
  ctx.fill();

  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup(category))}`;
  await img.decode();
  ctx.drawImage(img, c - 9, c - 9, 18, 18);

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/* ── Component ─────────────────────────────────────── */

export default function MapCanvas({
  data,
  visible,
  found,
  hideFound,
  selectedId,
  focusToken,
  onSelect,
  editMode = false,
}: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editPoint, setEditPoint] = useState<{ x: number; y: number } | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const { art } = data;

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    const b = artBounds(art);
    // Generous pan limits: on wide screens the full map plus the sidebar needs room around the art,
    // and MapLibre won't zoom out past what maxBounds can fill.
    const padX = (b.east - b.west) * 1.2;
    const padY = (b.north - b.south) * 0.6;
    // Zoom where one art pixel is two screen pixels: past that the image just gets blurry.
    // Real XYZ tiles (art.bounds) are full resolution at their own top zoom.
    const maxZoom = art.bounds && art.tiles
      ? art.tiles.maxZoom + 1
      : Math.log2((Math.max(art.width, art.height) * 360) / 512) + 1;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: container.current,
        style: {
          version: 8,
          sources: {
            art: art.tiles
              ? {
                  type: "raster",
                  // Tile URLs must be absolute (MapLibre loads them in a worker). No `new URL()`:
                  // it would percent-encode the {z}/{x}/{y} placeholders.
                  tiles: [art.tiles.url.startsWith("/") ? window.location.origin + art.tiles.url : art.tiles.url],
                  tileSize: 256,
                  minzoom: art.tiles.minZoom,
                  maxzoom: art.tiles.maxZoom,
                  bounds: [b.west, b.south, b.east, b.north],
                }
              : {
                  type: "image",
                  url: art.imageUrl,
                  coordinates: [
                    [b.west, b.north],
                    [b.east, b.north],
                    [b.east, b.south],
                    [b.west, b.south],
                  ],
                },
          },
          layers: [
            { id: "sea", type: "background", paint: { "background-color": art.background ?? "#00b0cc" } },
            { id: "art", type: "raster", source: "art", paint: { "raster-fade-duration": 0 } },
          ],
        },
        bounds: [b.west, b.south, b.east, b.north],
        fitBoundsOptions: { padding: 24 },
        maxBounds: [b.west - padX, b.south - padY, b.east + padX, b.north + padY],
        maxZoom,
        renderWorldCopies: false,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
    } catch {
      setFailed(true); // no WebGL
      return;
    }
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;

    map.on("load", async () => {
      await Promise.all(
        data.categories.map(async (cat) => {
          try {
            if (!map.hasImage(iconName(cat.id))) map.addImage(iconName(cat.id), await buildIcon(cat), { pixelRatio: 2 });
          } catch {
            /* icon failed to draw: the layer falls back to no icon for that category */
          }
        }),
      );
      if (!mapRef.current) return; // unmounted while icons were drawing

      map.addSource(SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] }, promoteId: "id" });
      map.addLayer({
        id: HALO_LAYER,
        type: "circle",
        source: SOURCE,
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-radius": 24,
          "circle-color": ["get", "color"],
          "circle-opacity": 0.25,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
          "circle-stroke-opacity": 0.9,
        },
      });
      map.addLayer({
        id: ICON_LAYER,
        type: "symbol",
        source: SOURCE,
        layout: {
          "icon-image": ["get", "icon"],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": ["interpolate", ["linear"], ["zoom"], maxZoom - 5, 0.7, maxZoom - 2, 1],
          "symbol-sort-key": ["case", ["get", "found"], 0, 1],
        },
        paint: { "icon-opacity": ["case", ["get", "found"], 0.4, 1] },
      });

      map.on("click", ICON_LAYER, (e: MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === "string") onSelectRef.current(id);
      });
      map.on("click", (e) => {
        if (!map.queryRenderedFeatures(e.point, { layers: [ICON_LAYER] }).length) onSelectRef.current(null);
      });
      map.on("mouseenter", ICON_LAYER, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", ICON_LAYER, () => (map.getCanvas().style.cursor = ""));

      // Fit the whole map now that the container has its real size, clear of the sidebar.
      map.fitBounds([b.west, b.south, b.east, b.north], { padding: viewPadding(map), animate: false });
      map.setMinZoom(map.getZoom() - 1);

      // Region names as HTML labels (no glyph server needed).
      for (const region of data.regions) {
        const el = document.createElement("div");
        el.className = "vcf-map-region-label";
        el.textContent = region.title;
        new Marker({ element: el, anchor: "center" }).setLngLat(toLngLat(art, region.x, region.y)).addTo(map);
      }

      setReady(true);
    });

    return () => {
      mapRef.current = null;
      map.remove();
    };
    // The map is built once per dataset; later prop changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Marker data (positions, found state).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const colors = new Map(data.categories.map((c) => [c.id, c.color]));
    const source = map.getSource(SOURCE) as unknown as { setData: (d: GeoJSON.FeatureCollection) => void } | undefined;
    source?.setData({
      type: "FeatureCollection",
      features: data.locations.map((l) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: toLngLat(art, l.x, l.y) },
        properties: {
          id: l.id,
          cat: l.categoryId,
          icon: iconName(l.categoryId),
          color: colors.get(l.categoryId) ?? "#00e5ff",
          found: found.has(l.id),
        },
      })),
    });
  }, [ready, data, art, found]);

  // Category filter + hide found.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const filter: FilterSpecification = [
      "all",
      ["in", ["get", "cat"], ["literal", [...visible]]],
      hideFound ? ["!", ["get", "found"]] : true,
    ];
    map.setFilter(ICON_LAYER, filter);
  }, [ready, visible, hideFound]);

  // Selection halo.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter(HALO_LAYER, ["==", ["get", "id"], selectedId ?? ""]);
  }, [ready, selectedId]);

  // Camera: move to the selected marker when asked.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !selectedId || focusToken === 0) return;
    const loc = data.locations.find((l) => l.id === selectedId);
    if (!loc) return;
    // Land the marker in the visible area: between the sidebar and the detail panel on desktop,
    // above the bottom sheet on phones.
    const el = map.getContainer();
    const wide = el.clientWidth >= 1024;
    const offset: [number, number] = wide ? [(352 - 392) / 2, 0] : [0, -Math.round(el.clientHeight * 0.28)];
    map.flyTo({
      center: toLngLat(art, loc.x, loc.y),
      zoom: Math.max(map.getZoom(), map.getMaxZoom() - 2),
      offset,
      speed: 1.6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusToken]);

  // Editor helper: click anywhere to read art-pixel coordinates.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !editMode) return;
    const handler = (e: { lngLat: { lng: number; lat: number } }) => setEditPoint(fromLngLat(art, e.lngLat.lng, e.lngLat.lat));
    map.on("click", handler);
    return () => {
      map.off("click", handler);
    };
  }, [ready, editMode, art]);

  const zoomBy = (d: number) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + d, duration: 250 });
  const resetView = () => {
    const b = artBounds(art);
    const map = mapRef.current;
    if (map) map.fitBounds([b.west, b.south, b.east, b.north], { padding: viewPadding(map), duration: 500 });
  };

  return (
    <div className="absolute inset-0">
      {/* maplibre-gl.css makes this element position:relative, so size it explicitly */}
      <div ref={container} className="h-full w-full" aria-label={`Interactive map of ${art.title}`} role="region" />

      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Your browser can’t display the interactive map (WebGL is unavailable). The region index below lists every
          location.
        </div>
      )}
      {!ready && !failed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="animate-pulse font-mono text-xs uppercase tracking-[0.3em] text-neon-blue">Loading map…</span>
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute bottom-24 right-3 z-10 flex flex-col gap-2 lg:bottom-6">
        {[
          { label: "Zoom in", icon: Plus, onClick: () => zoomBy(1) },
          { label: "Zoom out", icon: Minus, onClick: () => zoomBy(-1) },
          { label: "Show whole map", icon: Maximize, onClick: resetView },
        ].map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className="glass-strong flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-neon-blue"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>

      {editMode && (
        <div className="glass-strong absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-lg px-4 py-2 font-mono text-xs">
          <span className="mr-2 inline-flex items-center gap-1 text-neon-pink">
            <Crosshair className="h-3.5 w-3.5" /> Edit mode
          </span>
          {editPoint ? (
            <>
              X <strong className="text-neon-blue">{editPoint.x}</strong> · Y{" "}
              <strong className="text-neon-blue">{editPoint.y}</strong>
              <button
                type="button"
                className="ml-3 underline hover:text-neon-blue"
                onClick={() => navigator.clipboard?.writeText(`${editPoint.x}, ${editPoint.y}`)}
              >
                copy
              </button>
            </>
          ) : (
            "Click the map to read X / Y for WordPress"
          )}
        </div>
      )}
    </div>
  );
}
