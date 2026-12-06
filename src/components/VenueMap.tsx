"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export interface MapVenue {
  id: string;
  name: string;
  lat: number;
  lng: number;
  neighbourhood: string | null;
  upcomingCount: number;
}

// Chennai's rough bounding box, used as the initial view.
const CHENNAI_CENTER: [number, number] = [80.237617, 13.0827];

export default function VenueMap({ venues, onSelect }: { venues: MapVenue[]; onSelect?: (venueId: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let map: MLMap | undefined;
    let markers: Marker[] = [];
    (async () => {
      const maplibregl = await import("maplibre-gl");
      if (!containerRef.current) return;
      map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              // OpenStreetMap's standard tile endpoint, used lightly (one map view per
              // page load) and attributed below per their tile usage policy.
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution: "© OpenStreetMap contributors",
            },
          },
          layers: [{ id: "osm", type: "raster", source: "osm" }],
        },
        center: CHENNAI_CENTER,
        zoom: 11,
      });
      mapRef.current = map ?? null;
      map!.on("load", () => setReady(true));

      markers = venues
        .filter((v) => v.lat && v.lng)
        .map((v) => {
          const el = document.createElement("button");
          el.type = "button";
          el.className =
            "flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-white bg-emerald-700 px-1.5 text-xs font-bold text-white shadow";
          el.textContent = v.upcomingCount > 0 ? String(v.upcomingCount) : "";
          el.title = v.name;
          el.addEventListener("click", () => onSelect?.(v.id));
          const marker = new maplibregl.Marker({ element: el }).setLngLat([v.lng, v.lat]).addTo(map!);
          return marker;
        });
    })();

    return () => {
      markers.forEach((m) => m.remove());
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-neutral-200">
      <div ref={containerRef} className="h-full w-full" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-neutral-50 text-sm text-neutral-400">Loading map…</div>
      )}
    </div>
  );
}
